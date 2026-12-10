import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { almacenEnMemoria } from "../../lib/datos.js";
import {
  devolverEquipo,
  entregarEquipo,
  ErrorDePrestamos,
  hoyEnMadrid,
  listarEquiposConEstado,
  listarVencidos,
  obtenerHistorial,
  prestarEquipo,
  solicitarEquipo,
  validarDevolucion,
} from "./prestamos.js";

/** El día que fija la prueba: los casos de fecha no dependen del día en que se ejecuta. */
const HOY = "2026-12-09";

describe("hoyEnMadrid", () => {
  it("cuenta el día de Madrid, no el de UTC: a las 23:30 UTC ya es el día siguiente en Madrid", () => {
    expect(hoyEnMadrid(new Date("2026-12-08T23:30:00Z"))).toBe("2026-12-09");
  });
});

/** El error que lanza la función, para comprobar su código y su mensaje. */
function errorDe(funcion: () => void): unknown {
  try {
    funcion();
  } catch (error: unknown) {
    return error;
  }
  return undefined;
}

describe("validarDevolucion", () => {
  it("acepta una fecha real de hoy o de después", () => {
    expect(() => {
      validarDevolucion("2026-12-09", HOY);
    }).not.toThrow();
    expect(() => {
      validarDevolucion("2026-12-20", HOY);
    }).not.toThrow();
  });

  it("responde 400 «La fecha de devolución ya ha pasado» si la fecha es anterior a hoy", () => {
    expect(
      errorDe(() => {
        validarDevolucion("2026-12-08", HOY);
      }),
    ).toMatchObject({
      status: 400,
      message: "La fecha de devolución ya ha pasado",
    });
  });

  it("responde 400 «La fecha de devolución no es válida» si la fecha no existe en el calendario", () => {
    expect(
      errorDe(() => {
        validarDevolucion("2026-02-30", HOY);
      }),
    ).toMatchObject({
      status: 400,
      message: "La fecha de devolución no es válida",
    });
  });

  it("responde 400 «La fecha de devolución no es válida» si no tiene el formato AAAA-MM-DD", () => {
    for (const formato of ["20/12/2026", "2026-12-9", "2026-12-20T00:00", "hoy"]) {
      expect(
        errorDe(() => {
          validarDevolucion(formato, HOY);
        }),
      ).toMatchObject({
        status: 400,
        message: "La fecha de devolución no es válida",
      });
    }
  });
});

describe("listarEquiposConEstado", () => {
  it("enseña disponible un equipo sin préstamos ni reservas, sin persona ni devolución", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    expect(await listarEquiposConEstado(almacen)).toEqual([{ id: "eq-1", nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("enseña el estado, la persona y la devolución de un equipo prestado", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-2", { id: "eq-2", nombre: "Monitor 02" });
    await almacen.guardar("prestamos_equipos", "eq-2", {
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2099-11-20",
    });
    expect(await listarEquiposConEstado(almacen)).toEqual([
      { id: "eq-2", nombre: "Monitor 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("enseña reservado el equipo reservado a nombre de una persona", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-3", { id: "eq-3", nombre: "Portátil 08" });
    await almacen.guardar("prestamos_equipos", "eq-3", {
      estado: "reservado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
    expect(await listarEquiposConEstado(almacen)).toEqual([
      { id: "eq-3", nombre: "Portátil 08", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("devuelve una lista vacía si no hay equipos dados de alta", async () => {
    expect(await listarEquiposConEstado(almacenEnMemoria())).toEqual([]);
  });
});

describe("solicitarEquipo", () => {
  it("reserva un equipo disponible a nombre de la persona con su devolución", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    expect(await solicitarEquipo(almacen, "eq-1", "ana.perez@empresa.com", "2099-11-20")).toEqual({
      id: "eq-1",
      nombre: "Portátil 07",
      estado: "reservado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
    expect(await listarEquiposConEstado(almacen)).toEqual([
      {
        id: "eq-1",
        nombre: "Portátil 07",
        estado: "reservado",
        persona: "ana.perez@empresa.com",
        devolucion: "2099-11-20",
      },
    ]);
  });

  it("responde 409 «El equipo no está disponible» si el equipo ya está reservado por otra persona", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    await solicitarEquipo(almacen, "eq-1", "luis.gomez@empresa.com", "2099-11-20");
    const error = await solicitarEquipo(almacen, "eq-1", "ana.perez@empresa.com", "2099-11-20").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorDePrestamos);
    expect(error).toMatchObject({ status: 409, message: "El equipo no está disponible" });
  });

  it("responde 404 «No existe el equipo» si el equipo no está dado de alta", async () => {
    const error = await solicitarEquipo(almacenEnMemoria(), "no-existe", "ana.perez@empresa.com", "2099-11-20").catch(
      (e: unknown) => e,
    );
    expect(error).toMatchObject({ status: 404, message: "No existe el equipo" });
  });

  it("con dos solicitudes a la vez, una reserva el equipo y la otra recibe 409", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    const resultados = await Promise.allSettled([
      solicitarEquipo(almacen, "eq-1", "ana.perez@empresa.com", "2099-11-20"),
      solicitarEquipo(almacen, "eq-1", "luis.gomez@empresa.com", "2099-11-20"),
    ]);
    expect(resultados.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    const rechazo = resultados.find((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(rechazo?.reason).toMatchObject({ status: 409, message: "El equipo no está disponible" });
  });

  it("reserva con una devolución posterior a hoy", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    expect(await solicitarEquipo(almacen, "eq-1", "ana.perez@empresa.com", "2026-12-20", HOY)).toMatchObject({
      estado: "reservado",
      devolucion: "2026-12-20",
    });
  });

  it("responde 400 «La fecha de devolución ya ha pasado» y no reserva el equipo si la devolución es anterior a hoy", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    const error = await solicitarEquipo(almacen, "eq-1", "ana.perez@empresa.com", "2026-12-08", HOY).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 400, message: "La fecha de devolución ya ha pasado" });
    expect(await listarEquiposConEstado(almacen)).toEqual([{ id: "eq-1", nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("responde 400 «La fecha de devolución no es válida» si la fecha no existe, aunque el equipo esté libre", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    const error = await solicitarEquipo(almacen, "eq-1", "ana.perez@empresa.com", "2026-02-30", HOY).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 400, message: "La fecha de devolución no es válida" });
  });
});

describe("entregarEquipo", () => {
  it("pasa el equipo reservado a prestado, con la misma persona y fecha de devolución", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    await solicitarEquipo(almacen, "eq-1", "ana.perez@empresa.com", "2099-11-20");
    expect(await entregarEquipo(almacen, "eq-1")).toEqual({
      id: "eq-1",
      nombre: "Portátil 07",
      estado: "prestado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
    expect(await listarEquiposConEstado(almacen)).toEqual([
      {
        id: "eq-1",
        nombre: "Portátil 07",
        estado: "prestado",
        persona: "ana.perez@empresa.com",
        devolucion: "2099-11-20",
      },
    ]);
  });

  it("responde 409 «El equipo no está reservado» si el equipo está disponible", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    const error = await entregarEquipo(almacen, "eq-1").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorDePrestamos);
    expect(error).toMatchObject({ status: 409, message: "El equipo no está reservado" });
  });

  it("responde 409 «El equipo no está reservado» si el equipo ya está prestado", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    await solicitarEquipo(almacen, "eq-1", "ana.perez@empresa.com", "2099-11-20");
    await entregarEquipo(almacen, "eq-1");
    const error = await entregarEquipo(almacen, "eq-1").catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 409, message: "El equipo no está reservado" });
  });

  it("responde 404 «No existe el equipo» si el equipo no está dado de alta", async () => {
    const error = await entregarEquipo(almacenEnMemoria(), "no-existe").catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 404, message: "No existe el equipo" });
  });
});

describe("devolverEquipo", () => {
  it("deja disponible un equipo prestado, sin persona ni devolución", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    await prestarEquipo(almacen, "eq-1", "luis.gomez@empresa.com", "2099-11-20");
    expect(await devolverEquipo(almacen, "eq-1")).toEqual({ id: "eq-1", nombre: "Monitor 02", estado: "disponible" });
    expect(await listarEquiposConEstado(almacen)).toEqual([{ id: "eq-1", nombre: "Monitor 02", estado: "disponible" }]);
  });

  it("responde 409 «El equipo no está prestado» si el equipo está disponible", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    const error = await devolverEquipo(almacen, "eq-1").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorDePrestamos);
    expect(error).toMatchObject({ status: 409, message: "El equipo no está prestado" });
  });

  it("responde 409 «El equipo no está prestado» si el equipo solo está reservado, y no lo libera", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    await solicitarEquipo(almacen, "eq-1", "ana.perez@empresa.com", "2099-11-20");
    const error = await devolverEquipo(almacen, "eq-1").catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 409, message: "El equipo no está prestado" });
    expect(await listarEquiposConEstado(almacen)).toEqual([
      {
        id: "eq-1",
        nombre: "Monitor 02",
        estado: "reservado",
        persona: "ana.perez@empresa.com",
        devolucion: "2099-11-20",
      },
    ]);
  });

  it("responde 404 «No existe el equipo» si el equipo no está dado de alta", async () => {
    const error = await devolverEquipo(almacenEnMemoria(), "no-existe").catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 404, message: "No existe el equipo" });
  });
});

describe("listarVencidos", () => {
  it("lista los equipos prestados con devolución anterior a hoy, del más antiguo al más reciente", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    await almacen.guardar("equipos", "eq-2", { id: "eq-2", nombre: "Portátil 07" });
    await almacen.guardar("prestamos_equipos", "eq-1", {
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2026-12-01",
    });
    await almacen.guardar("prestamos_equipos", "eq-2", {
      estado: "prestado",
      persona: "ana.perez@empresa.com",
      devolucion: "2026-11-20",
    });
    expect(await listarVencidos(almacen, HOY)).toEqual([
      { id: "eq-2", nombre: "Portátil 07", persona: "ana.perez@empresa.com", devolucion: "2026-11-20" },
      { id: "eq-1", nombre: "Monitor 02", persona: "luis.gomez@empresa.com", devolucion: "2026-12-01" },
    ]);
  });

  it("no lista un préstamo cuya devolución es hoy, ni los equipos reservados o disponibles", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Proyector 01" });
    await almacen.guardar("equipos", "eq-2", { id: "eq-2", nombre: "Portátil 08" });
    await almacen.guardar("equipos", "eq-3", { id: "eq-3", nombre: "Monitor 03" });
    await almacen.guardar("prestamos_equipos", "eq-1", {
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: HOY,
    });
    await almacen.guardar("prestamos_equipos", "eq-2", {
      estado: "reservado",
      persona: "ana.perez@empresa.com",
      devolucion: "2026-11-20",
    });
    expect(await listarVencidos(almacen, HOY)).toEqual([]);
  });

  it("usa el día de Madrid de ahora cuando no se le pasa uno", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    await almacen.guardar("prestamos_equipos", "eq-1", {
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2000-01-01",
    });
    expect(await listarVencidos(almacen)).toEqual([
      { id: "eq-1", nombre: "Monitor 02", persona: "luis.gomez@empresa.com", devolucion: "2000-01-01" },
    ]);
  });
});

describe("prestarEquipo", () => {
  it("presta un equipo disponible a la persona con su devolución", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    expect(await prestarEquipo(almacen, "eq-1", "luis.gomez@empresa.com", "2099-11-20")).toEqual({
      id: "eq-1",
      nombre: "Monitor 02",
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2099-11-20",
    });
    expect(await listarEquiposConEstado(almacen)).toEqual([
      {
        id: "eq-1",
        nombre: "Monitor 02",
        estado: "prestado",
        persona: "luis.gomez@empresa.com",
        devolucion: "2099-11-20",
      },
    ]);
  });

  it("acepta una devolución ya pasada: el préstamo registrado con retraso aparece entre los vencidos", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    expect(await prestarEquipo(almacen, "eq-1", "luis.gomez@empresa.com", "2000-01-01")).toMatchObject({
      estado: "prestado",
      devolucion: "2000-01-01",
    });
  });

  it("responde 409 «El equipo no está disponible» si el equipo ya está reservado", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    await solicitarEquipo(almacen, "eq-1", "ana.perez@empresa.com", "2099-11-20");
    const error = await prestarEquipo(almacen, "eq-1", "luis.gomez@empresa.com", "2099-11-20").catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 409, message: "El equipo no está disponible" });
  });

  it("responde 400 «Faltan la persona o la fecha de devolución» si falta la persona o la fecha", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    const casos: [string, string][] = [
      ["", "2099-11-20"],
      ["   ", "2099-11-20"],
      ["luis.gomez@empresa.com", ""],
    ];
    for (const [persona, devolucion] of casos) {
      const error = await prestarEquipo(almacen, "eq-1", persona, devolucion).catch((e: unknown) => e);
      expect(error).toMatchObject({ status: 400, message: "Faltan la persona o la fecha de devolución" });
    }
  });

  it("responde 400 «La fecha de devolución no es válida» si la fecha no existe, y no presta el equipo", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    const error = await prestarEquipo(almacen, "eq-1", "luis.gomez@empresa.com", "2026-02-30").catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 400, message: "La fecha de devolución no es válida" });
    expect(await listarEquiposConEstado(almacen)).toEqual([{ id: "eq-1", nombre: "Monitor 02", estado: "disponible" }]);
  });

  it("responde 404 «No existe el equipo» si el equipo no está dado de alta", async () => {
    const error = await prestarEquipo(almacenEnMemoria(), "no-existe", "luis.gomez@empresa.com", "2099-11-20").catch(
      (e: unknown) => e,
    );
    expect(error).toMatchObject({ status: 404, message: "No existe el equipo" });
  });

  it("con una solicitud y un préstamo a la vez, uno sale bien y el otro recibe 409", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    const resultados = await Promise.allSettled([
      solicitarEquipo(almacen, "eq-1", "ana.perez@empresa.com", "2099-11-20"),
      prestarEquipo(almacen, "eq-1", "luis.gomez@empresa.com", "2099-11-20"),
    ]);
    expect(resultados.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    const rechazo = resultados.find((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(rechazo?.reason).toMatchObject({ status: 409, message: "El equipo no está disponible" });
  });
});

describe("obtenerHistorial", () => {
  // Solo se fija la hora de Date: así el orden de las entradas sale de cuándo se hicieron, no del día real.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("lista los préstamos del más reciente al más antiguo, con persona, devolución y estado", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    vi.setSystemTime(new Date("2026-11-01T10:00:00Z"));
    await prestarEquipo(almacen, "eq-1", "luis.gomez@empresa.com", "2026-11-20");
    vi.setSystemTime(new Date("2026-11-20T10:00:00Z"));
    await devolverEquipo(almacen, "eq-1");
    vi.setSystemTime(new Date("2026-12-01T10:00:00Z"));
    await solicitarEquipo(almacen, "eq-1", "ana.perez@empresa.com", "2099-11-20");
    expect(await obtenerHistorial(almacen, "eq-1")).toEqual([
      { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
      { persona: "luis.gomez@empresa.com", devolucion: "2026-11-20", estado: "devuelto" },
    ]);
  });

  it("cambia el estado de la entrada al entregar y al devolver, sin crear otra", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    await solicitarEquipo(almacen, "eq-1", "ana.perez@empresa.com", "2099-11-20");
    await entregarEquipo(almacen, "eq-1");
    expect(await obtenerHistorial(almacen, "eq-1")).toEqual([
      { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado" },
    ]);
    await devolverEquipo(almacen, "eq-1");
    expect(await obtenerHistorial(almacen, "eq-1")).toEqual([
      { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "devuelto" },
    ]);
  });

  it("no mezcla los préstamos de otro equipo", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    await almacen.guardar("equipos", "eq-2", { id: "eq-2", nombre: "Monitor 02" });
    await prestarEquipo(almacen, "eq-2", "luis.gomez@empresa.com", "2099-11-20");
    expect(await obtenerHistorial(almacen, "eq-1")).toEqual([]);
  });

  it("responde 404 «No existe el equipo» si el equipo no está dado de alta", async () => {
    const error = await obtenerHistorial(almacenEnMemoria(), "no-existe").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorDePrestamos);
    expect(error).toMatchObject({ status: 404, message: "No existe el equipo" });
  });

  it("entrega una situación anterior al historial, sin entrada, y no falla al no tener que cambiarla", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    await almacen.guardar("prestamos_equipos", "eq-1", {
      estado: "reservado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
    expect(await entregarEquipo(almacen, "eq-1")).toMatchObject({ estado: "prestado" });
    expect(await obtenerHistorial(almacen, "eq-1")).toEqual([]);
  });
});
