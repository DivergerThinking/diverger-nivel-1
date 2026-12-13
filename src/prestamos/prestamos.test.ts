import { describe, expect, it } from "vitest";
import { almacenEnMemoria } from "../../lib/datos.js";
import { crearEquipo } from "../equipos/equipos.js";
import {
  datosDePrestamo,
  devolverEquipo,
  entregarEquipo,
  ESTADOS,
  esFechaReal,
  fechaDeSolicitud,
  hoyEnMadrid,
  listarVencidos,
  obtenerHistorial,
  prestarEquipo,
  PRESTAMOS,
  solicitarEquipo,
  type DocumentoEstado,
  type DocumentoPrestamo,
} from "./prestamos.js";

describe("hoy en Madrid", () => {
  it("es el día de Madrid, no el de UTC", () => {
    // 23:30 UTC del 12 de diciembre son las 00:30 del 13 en Madrid (CET, UTC+1).
    expect(hoyEnMadrid(new Date("2026-12-12T23:30:00Z"))).toBe("2026-12-13");
    // 22:30 UTC del 30 de junio son las 00:30 del 1 de julio en Madrid (CEST, UTC+2).
    expect(hoyEnMadrid(new Date("2026-06-30T22:30:00Z"))).toBe("2026-07-01");
    expect(hoyEnMadrid(new Date("2026-12-13T10:00:00Z"))).toBe("2026-12-13");
  });
});

describe("fecha real", () => {
  it("acepta una fecha AAAA-MM-DD que existe", () => {
    expect(esFechaReal("2099-11-20")).toBe(true);
    expect(esFechaReal("2028-02-29")).toBe(true);
  });

  it("rechaza una fecha que no existe o con otro formato", () => {
    for (const texto of ["2026-02-30", "2027-02-29", "2026-13-01", "2026-00-10", "2026-1-5", "20/11/2099", "2099-11-20T00:00:00Z", ""]) {
      expect(esFechaReal(texto), texto).toBe(false);
    }
  });
});

describe("fecha de devolución de una solicitud", () => {
  it("con hoy 2026-12-13 en Madrid, el 2026-12-12 ya ha pasado", () => {
    expect(() => fechaDeSolicitud({ devolucion: "2026-12-12" }, "2026-12-13")).toThrow("La fecha de devolución ya ha pasado");
  });

  it("hoy mismo vale", () => {
    expect(fechaDeSolicitud({ devolucion: "2026-12-13" }, "2026-12-13")).toBe("2026-12-13");
  });

  it("sin fecha dice que falta", () => {
    for (const cuerpo of [{}, { devolucion: "" }, null, undefined]) {
      expect(() => fechaDeSolicitud(cuerpo, "2026-12-13")).toThrow("Falta la fecha de devolución");
    }
  });

  it("una fecha que no existe no es válida", () => {
    expect(() => fechaDeSolicitud({ devolucion: "2026-02-30" }, "2020-01-01")).toThrow("La fecha de devolución no es válida");
    expect(() => fechaDeSolicitud({ devolucion: 20991120 }, "2020-01-01")).toThrow("La fecha de devolución no es válida");
  });
});

describe("solicitar un equipo", () => {
  it("deja el equipo reservado a nombre de quien lo pide y apunta el préstamo para el historial", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Portátil 07");
    const equipo = await solicitarEquipo(almacen, id, "ana.perez@empresa.com", { devolucion: "2099-11-20" }, "2026-12-13");
    expect(equipo).toEqual({ id, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const [prestamo] = await almacen.listar<DocumentoPrestamo>(PRESTAMOS);
    expect(prestamo).toMatchObject({ equipoId: id, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" });
    expect(await almacen.obtener(ESTADOS, id)).toEqual({
      equipoId: id,
      estado: "reservado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
      prestamoActivo: prestamo?.id,
    });
  });

  it("con la fecha pasada no reserva nada", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Portátil 07");
    await expect(solicitarEquipo(almacen, id, "ana.perez@empresa.com", { devolucion: "2026-12-12" }, "2026-12-13")).rejects.toMatchObject({
      status: 400,
      message: "La fecha de devolución ya ha pasado",
    });
    expect(await almacen.obtener(ESTADOS, id)).toBeUndefined();
    expect(await almacen.listar(PRESTAMOS)).toEqual([]);
  });

  it("un equipo que no existe da 404", async () => {
    const almacen = almacenEnMemoria();
    await expect(solicitarEquipo(almacen, "no-existe", "ana.perez@empresa.com", { devolucion: "2099-11-20" }, "2026-12-13")).rejects.toMatchObject({
      status: 404,
      message: "No existe el equipo",
    });
  });

  it("de dos solicitudes a la vez sobre el mismo equipo solo sale bien una", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Portátil 07");
    const resultados = await Promise.allSettled([
      solicitarEquipo(almacen, id, "ana.perez@empresa.com", { devolucion: "2099-11-20" }, "2026-12-13"),
      solicitarEquipo(almacen, id, "luis.gomez@empresa.com", { devolucion: "2099-11-20" }, "2026-12-13"),
    ]);
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const [rechazada] = resultados.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(rechazada?.reason as unknown).toMatchObject({ status: 409, message: "El equipo no está disponible" });
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });
});

describe("entregar un equipo", () => {
  it("el equipo reservado pasa a prestado con la misma persona y devolución, y el préstamo del historial también", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Portátil 07");
    await solicitarEquipo(almacen, id, "ana.perez@empresa.com", { devolucion: "2099-11-20" }, "2026-12-13");

    const equipo = await entregarEquipo(almacen, id);
    expect(equipo).toEqual({ id, nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const [prestamo] = await almacen.listar<DocumentoPrestamo>(PRESTAMOS);
    expect(prestamo).toMatchObject({ equipoId: id, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado" });
    expect(await almacen.obtener(ESTADOS, id)).toEqual({
      equipoId: id,
      estado: "prestado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
      prestamoActivo: prestamo?.id,
    });
  });

  it("un equipo disponible da 409 «El equipo no está reservado» y sigue disponible", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Proyector 01");
    await expect(entregarEquipo(almacen, id)).rejects.toMatchObject({ status: 409, message: "El equipo no está reservado" });
    expect(await almacen.obtener(ESTADOS, id)).toBeUndefined();
  });

  it("un equipo prestado da 409 «El equipo no está reservado»", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Monitor 02");
    await almacen.guardar(ESTADOS, id, {
      equipoId: id,
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2099-11-20",
      prestamoActivo: "p-1",
    } satisfies DocumentoEstado);
    await expect(entregarEquipo(almacen, id)).rejects.toMatchObject({ status: 409, message: "El equipo no está reservado" });
  });

  it("un equipo que no existe da 404 «No existe el equipo»", async () => {
    const almacen = almacenEnMemoria();
    await expect(entregarEquipo(almacen, "no-existe")).rejects.toMatchObject({ status: 404, message: "No existe el equipo" });
  });
});

describe("datos de un préstamo en el mostrador", () => {
  it("devuelve la persona y la fecha, también si la fecha ya ha pasado", () => {
    expect(datosDePrestamo({ persona: "ana.perez@empresa.com", devolucion: "2099-11-20" })).toEqual({ persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(datosDePrestamo({ persona: " ana.perez@empresa.com ", devolucion: "2020-12-01" })).toEqual({ persona: "ana.perez@empresa.com", devolucion: "2020-12-01" });
  });

  it("sin la persona o sin la fecha dice que faltan", () => {
    for (const cuerpo of [
      { devolucion: "2099-11-20" },
      { persona: "", devolucion: "2099-11-20" },
      { persona: "   ", devolucion: "2099-11-20" },
      { persona: "ana.perez@empresa.com" },
      { persona: "ana.perez@empresa.com", devolucion: "" },
      {},
      null,
      undefined,
    ]) {
      expect(() => datosDePrestamo(cuerpo), JSON.stringify(cuerpo)).toThrow("Faltan la persona o la fecha de devolución");
    }
  });

  it("una fecha que no existe no es válida", () => {
    expect(() => datosDePrestamo({ persona: "ana.perez@empresa.com", devolucion: "2026-02-30" })).toThrow("La fecha de devolución no es válida");
    expect(() => datosDePrestamo({ persona: "ana.perez@empresa.com", devolucion: 20991120 })).toThrow("La fecha de devolución no es válida");
  });
});

describe("prestar un equipo en el mostrador", () => {
  it("deja el equipo disponible prestado a la persona y apunta el préstamo para el historial", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Proyector 01");
    const equipo = await prestarEquipo(almacen, id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(equipo).toEqual({ id, nombre: "Proyector 01", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const [prestamo] = await almacen.listar<DocumentoPrestamo>(PRESTAMOS);
    expect(prestamo).toMatchObject({ equipoId: id, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado" });
    expect(await almacen.obtener(ESTADOS, id)).toEqual({
      equipoId: id,
      estado: "prestado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
      prestamoActivo: prestamo?.id,
    });
  });

  it("con una fecha pasada lo presta igual y ya aparece entre los vencidos", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Proyector 01");
    const equipo = await prestarEquipo(almacen, id, { persona: "ana.perez@empresa.com", devolucion: "2020-12-01" });
    expect(equipo).toMatchObject({ estado: "prestado", devolucion: "2020-12-01" });
    expect(await listarVencidos(almacen, "2020-12-13")).toEqual([{ id, nombre: "Proyector 01", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" }]);
  });

  it("sin persona da 400 y no presta nada", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Proyector 01");
    await expect(prestarEquipo(almacen, id, { devolucion: "2099-11-20" })).rejects.toMatchObject({
      status: 400,
      message: "Faltan la persona o la fecha de devolución",
    });
    expect(await almacen.obtener(ESTADOS, id)).toBeUndefined();
    expect(await almacen.listar(PRESTAMOS)).toEqual([]);
  });

  it("un equipo reservado da 409 «El equipo no está disponible» y sigue reservado a la misma persona", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Portátil 07");
    await solicitarEquipo(almacen, id, "luis.gomez@empresa.com", { devolucion: "2099-11-20" }, "2026-12-13");
    await expect(prestarEquipo(almacen, id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" })).rejects.toMatchObject({
      status: 409,
      message: "El equipo no está disponible",
    });
    expect(await almacen.obtener(ESTADOS, id)).toMatchObject({ estado: "reservado", persona: "luis.gomez@empresa.com" });
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });

  it("un equipo que no existe da 404 «No existe el equipo»", async () => {
    const almacen = almacenEnMemoria();
    await expect(prestarEquipo(almacen, "no-existe", { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" })).rejects.toMatchObject({
      status: 404,
      message: "No existe el equipo",
    });
  });

  it("de una solicitud y un préstamo a la vez sobre el mismo equipo solo sale bien uno", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Portátil 07");
    const resultados = await Promise.allSettled([
      solicitarEquipo(almacen, id, "ana.perez@empresa.com", { devolucion: "2099-11-20" }, "2026-12-13"),
      prestarEquipo(almacen, id, { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }),
    ]);
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const [rechazada] = resultados.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(rechazada?.reason as unknown).toMatchObject({ status: 409, message: "El equipo no está disponible" });
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });
});

describe("devolver un equipo", () => {
  it("el equipo prestado vuelve a disponible sin persona ni devolución, y el préstamo del historial queda devuelto", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Proyector 01");
    await prestarEquipo(almacen, id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });

    const equipo = await devolverEquipo(almacen, id);
    expect(equipo).toEqual({ id, nombre: "Proyector 01", estado: "disponible" });
    expect(await almacen.obtener(ESTADOS, id)).toBeUndefined();
    const [prestamo] = await almacen.listar<DocumentoPrestamo>(PRESTAMOS);
    expect(prestamo).toMatchObject({ equipoId: id, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "devuelto" });
  });

  it("un equipo devuelto se puede volver a prestar", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Proyector 01");
    await prestarEquipo(almacen, id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    await devolverEquipo(almacen, id);
    const equipo = await prestarEquipo(almacen, id, { persona: "luis.gomez@empresa.com", devolucion: "2099-11-21" });
    expect(equipo.estado).toBe("prestado");
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(2);
  });

  it("un equipo reservado da 409 «El equipo no está prestado» y sigue reservado", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Portátil 07");
    await solicitarEquipo(almacen, id, "luis.gomez@empresa.com", { devolucion: "2099-11-20" }, "2026-12-13");
    await expect(devolverEquipo(almacen, id)).rejects.toMatchObject({ status: 409, message: "El equipo no está prestado" });
    expect(await almacen.obtener(ESTADOS, id)).toMatchObject({ estado: "reservado", persona: "luis.gomez@empresa.com" });
  });

  it("un equipo disponible da 409 «El equipo no está prestado»", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Monitor 02");
    await expect(devolverEquipo(almacen, id)).rejects.toMatchObject({ status: 409, message: "El equipo no está prestado" });
  });

  it("un equipo que no existe da 404 «No existe el equipo»", async () => {
    const almacen = almacenEnMemoria();
    await expect(devolverEquipo(almacen, "no-existe")).rejects.toMatchObject({ status: 404, message: "No existe el equipo" });
  });
});

describe("préstamos vencidos", () => {
  const estado = (equipoId: string, tipo: DocumentoEstado["estado"], devolucion: string): DocumentoEstado => ({
    equipoId,
    estado: tipo,
    persona: "ana.perez@empresa.com",
    devolucion,
    prestamoActivo: `p-${equipoId}`,
  });

  it("solo los prestados con devolución anterior a hoy, del más antiguo al más reciente", async () => {
    const almacen = almacenEnMemoria();
    const portatil = await crearEquipo(almacen, "Portátil 07");
    const proyector = await crearEquipo(almacen, "Proyector 01");
    const monitor = await crearEquipo(almacen, "Monitor 02");
    const otro = await crearEquipo(almacen, "Portátil 08");
    await almacen.guardar(ESTADOS, portatil.id, estado(portatil.id, "prestado", "2026-12-10"));
    await almacen.guardar(ESTADOS, proyector.id, estado(proyector.id, "prestado", "2026-12-01"));
    await almacen.guardar(ESTADOS, monitor.id, estado(monitor.id, "prestado", "2026-12-13"));
    await almacen.guardar(ESTADOS, otro.id, estado(otro.id, "reservado", "2026-12-01"));

    expect(await listarVencidos(almacen, "2026-12-13")).toEqual([
      { id: proyector.id, nombre: "Proyector 01", persona: "ana.perez@empresa.com", devolucion: "2026-12-01" },
      { id: portatil.id, nombre: "Portátil 07", persona: "ana.perez@empresa.com", devolucion: "2026-12-10" },
    ]);
  });

  it("un prestado hasta hoy y un reservado ya pasado no están vencidos: lista vacía", async () => {
    const almacen = almacenEnMemoria();
    const monitor = await crearEquipo(almacen, "Monitor 02");
    const portatil = await crearEquipo(almacen, "Portátil 08");
    await almacen.guardar(ESTADOS, monitor.id, estado(monitor.id, "prestado", "2026-12-13"));
    await almacen.guardar(ESTADOS, portatil.id, estado(portatil.id, "reservado", "2026-12-01"));

    expect(await listarVencidos(almacen, "2026-12-13")).toEqual([]);
  });
});

describe("historial de un equipo", () => {
  const prestamo = (id: string, equipoId: string, persona: string, estado: DocumentoPrestamo["estado"], creado: string): DocumentoPrestamo => ({
    id,
    equipoId,
    persona,
    devolucion: "2099-11-20",
    estado,
    creado,
  });

  it("solo los préstamos del equipo, del más reciente al más antiguo, con la persona, la devolución y el estado", async () => {
    const almacen = almacenEnMemoria();
    const proyector = await crearEquipo(almacen, "Proyector 01");
    const otro = await crearEquipo(almacen, "Portátil 07");
    await almacen.guardar(PRESTAMOS, "p-1", prestamo("p-1", proyector.id, "ana.perez@empresa.com", "devuelto", "2020-11-01T10:00:00.000Z"));
    await almacen.guardar(PRESTAMOS, "p-2", prestamo("p-2", proyector.id, "luis.gomez@empresa.com", "devuelto", "2020-11-20T10:00:00.000Z"));
    await almacen.guardar(PRESTAMOS, "p-3", prestamo("p-3", otro.id, "ana.perez@empresa.com", "prestado", "2020-11-25T10:00:00.000Z"));
    await almacen.guardar(PRESTAMOS, "p-4", prestamo("p-4", proyector.id, "ana.perez@empresa.com", "reservado", "2020-12-01T10:00:00.000Z"));

    expect(await obtenerHistorial(almacen, proyector.id)).toEqual([
      { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
      { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "devuelto" },
      { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "devuelto" },
    ]);
  });

  it("el préstamo activo va primero aunque se creara en el mismo milisegundo que el devuelto", async () => {
    const almacen = almacenEnMemoria();
    const proyector = await crearEquipo(almacen, "Proyector 01");
    await almacen.guardar(PRESTAMOS, "p-2", prestamo("p-2", proyector.id, "luis.gomez@empresa.com", "reservado", "2020-11-20T10:00:00.000Z"));
    await almacen.guardar(PRESTAMOS, "p-1", prestamo("p-1", proyector.id, "ana.perez@empresa.com", "devuelto", "2020-11-20T10:00:00.000Z"));

    expect((await obtenerHistorial(almacen, proyector.id)).map((entrada) => entrada.estado)).toEqual(["reservado", "devuelto"]);
  });

  it("un equipo sin préstamos tiene el historial vacío", async () => {
    const almacen = almacenEnMemoria();
    const { id } = await crearEquipo(almacen, "Monitor 02");
    expect(await obtenerHistorial(almacen, id)).toEqual([]);
  });

  it("un equipo que no existe da 404 «No existe el equipo»", async () => {
    const almacen = almacenEnMemoria();
    await expect(obtenerHistorial(almacen, "no-existe")).rejects.toMatchObject({ status: 404, message: "No existe el equipo" });
  });
});
