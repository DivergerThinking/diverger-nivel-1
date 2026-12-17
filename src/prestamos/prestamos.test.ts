import { describe, expect, it } from "vitest";
import { almacenEnMemoria } from "../../lib/datos.js";
import {
  PRESTAMOS,
  SITUACIONES,
  datosDelPrestamo,
  devolucionDeLaSolicitud,
  devolverEquipo,
  entregarEquipo,
  equipoConEstado,
  esFechaQueExiste,
  hoyEnMadrid,
  listarEquiposConEstado,
  listarVencidos,
  obtenerHistorial,
  prestarEquipo,
  solicitarEquipo,
  type DocumentoPrestamo,
  type Situacion,
} from "./prestamos.js";

const EQUIPO = { id: "6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f", nombre: "Portátil 07" };

describe("equipoConEstado", () => {
  it("sin situación guardada, el equipo está disponible y no lleva persona ni devolucion", () => {
    expect(equipoConEstado(EQUIPO, undefined)).toEqual({ ...EQUIPO, estado: "disponible" });
  });

  it("sin préstamo activo, el equipo está disponible", () => {
    expect(equipoConEstado(EQUIPO, { equipoId: EQUIPO.id, ultimoNumero: 3, prestamoActivo: null })).toEqual({ ...EQUIPO, estado: "disponible" });
  });

  it("con un préstamo prestado, lleva su estado, la persona y la devolución", () => {
    const situacion: Situacion = {
      equipoId: EQUIPO.id,
      ultimoNumero: 2,
      prestamoActivo: { numero: 2, persona: "ana.perez@empresa.com", devolucion: "2020-11-20", estado: "prestado" },
    };
    expect(equipoConEstado(EQUIPO, situacion)).toEqual({ ...EQUIPO, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" });
  });
});

describe("listarEquiposConEstado", () => {
  it("sin equipos dados de alta no da ninguno, aunque haya situaciones guardadas", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar(SITUACIONES, EQUIPO.id, { equipoId: EQUIPO.id, ultimoNumero: 0, prestamoActivo: null } satisfies Situacion);
    expect(await listarEquiposConEstado(almacen)).toEqual([]);
  });
});

describe("listarVencidos", () => {
  const prestado = (equipoId: string, devolucion: string): Situacion => ({
    equipoId,
    ultimoNumero: 1,
    prestamoActivo: { numero: 1, persona: "ana.perez@empresa.com", devolucion, estado: "prestado" },
  });

  it("sin equipos dados de alta no da ninguno, aunque haya situaciones vencidas guardadas", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar(SITUACIONES, EQUIPO.id, prestado(EQUIPO.id, "2020-01-10"));
    expect(await listarVencidos(almacen, "2030-06-15")).toEqual([]);
  });
});

describe("hoyEnMadrid", () => {
  it("da el día en Madrid, no el de UTC: a las 23:30 UTC del 31/12 ya es 1/1 en Madrid", () => {
    expect(hoyEnMadrid(new Date("2030-12-31T23:30:00Z"))).toBe("2031-01-01");
  });

  it("a las 21:30 UTC de un día de verano ya es el día siguiente en Madrid (UTC+2)", () => {
    expect(hoyEnMadrid(new Date("2030-07-14T22:30:00Z"))).toBe("2030-07-15");
    expect(hoyEnMadrid(new Date("2030-07-14T21:30:00Z"))).toBe("2030-07-14");
  });
});

describe("esFechaQueExiste", () => {
  it("acepta días que existen, también el 29 de febrero de un año bisiesto", () => {
    expect(esFechaQueExiste("2099-11-20")).toBe(true);
    expect(esFechaQueExiste("2028-02-29")).toBe(true);
  });

  it("rechaza días que no existen y textos sin la forma AAAA-MM-DD", () => {
    expect(esFechaQueExiste("2026-02-30")).toBe(false);
    expect(esFechaQueExiste("2027-02-29")).toBe(false);
    expect(esFechaQueExiste("2099-13-01")).toBe(false);
    expect(esFechaQueExiste("20/11/2099")).toBe(false);
    expect(esFechaQueExiste("2099-11-20T10:00:00Z")).toBe(false);
  });
});

describe("devolucionDeLaSolicitud", () => {
  const HOY = "2050-06-15";

  it("sin cuerpo, sin devolucion o con ella vacía, «Falta la fecha de devolución»", () => {
    for (const cuerpo of [undefined, null, "2099-11-20", [], {}, { devolucion: "" }, { devolucion: "  " }, { devolucion: null }]) {
      expect(devolucionDeLaSolicitud(cuerpo, HOY)).toEqual({ error: "Falta la fecha de devolución" });
    }
  });

  it("con un día que no existe o que no es texto, «La fecha de devolución no es válida»", () => {
    expect(devolucionDeLaSolicitud({ devolucion: "2026-02-30" }, HOY)).toEqual({ error: "La fecha de devolución no es válida" });
    expect(devolucionDeLaSolicitud({ devolucion: 20991120 }, HOY)).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("con un día anterior a hoy, «La fecha de devolución ya ha pasado»", () => {
    expect(devolucionDeLaSolicitud({ devolucion: "2050-06-14" }, HOY)).toEqual({ error: "La fecha de devolución ya ha pasado" });
  });

  it("la de hoy y las futuras valen", () => {
    expect(devolucionDeLaSolicitud({ devolucion: HOY }, HOY)).toEqual({ fecha: HOY });
    expect(devolucionDeLaSolicitud({ devolucion: "2050-06-16" }, HOY)).toEqual({ fecha: "2050-06-16" });
  });
});

describe("solicitarEquipo", () => {
  it("comprueba los datos antes que el equipo: un id que no existe con la fecha que falta da 400", async () => {
    const resultado = await solicitarEquipo(almacenEnMemoria(), "no-existe", "luis.gomez@empresa.com", {}, "2050-06-15");
    expect(resultado).toEqual({ status: 400, cuerpo: { error: "Falta la fecha de devolución" } });
  });

  it("HU-PRE-01: un equipo que no existe da 404 «No existe el equipo»", async () => {
    const resultado = await solicitarEquipo(almacenEnMemoria(), "no-existe", "luis.gomez@empresa.com", { devolucion: "2099-11-20" }, "2050-06-15");
    expect(resultado).toEqual({ status: 404, cuerpo: { error: "No existe el equipo" } });
  });
});

// Los casos con equipos dados de alta están en index.test.ts, que los da de alta con las rutas de equipos.
describe("entregarEquipo", () => {
  it("HU-PRE-02: un equipo que no existe da 404 «No existe el equipo», aunque tenga una situación guardada", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar(SITUACIONES, EQUIPO.id, {
      equipoId: EQUIPO.id,
      ultimoNumero: 1,
      prestamoActivo: { numero: 1, persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
    } satisfies Situacion);
    expect(await entregarEquipo(almacen, EQUIPO.id)).toEqual({ status: 404, cuerpo: { error: "No existe el equipo" } });
  });

  it("un id que no tiene forma de id de equipo da 404 «No existe el equipo»", async () => {
    expect(await entregarEquipo(almacenEnMemoria(), "no-existe")).toEqual({ status: 404, cuerpo: { error: "No existe el equipo" } });
  });
});

// Los casos con equipos dados de alta están en index.test.ts, que los da de alta con las rutas de equipos.
describe("devolverEquipo", () => {
  it("HU-PRE-04: un equipo que no existe da 404 «No existe el equipo», aunque tenga una situación guardada", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar(SITUACIONES, EQUIPO.id, {
      equipoId: EQUIPO.id,
      ultimoNumero: 1,
      prestamoActivo: { numero: 1, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado" },
    } satisfies Situacion);
    expect(await devolverEquipo(almacen, EQUIPO.id)).toEqual({ status: 404, cuerpo: { error: "No existe el equipo" } });
    expect(await almacen.obtener<Situacion>(SITUACIONES, EQUIPO.id)).toMatchObject({ prestamoActivo: { estado: "prestado" } });
  });

  it("un id que no tiene forma de id de equipo da 404 «No existe el equipo»", async () => {
    expect(await devolverEquipo(almacenEnMemoria(), "no-existe")).toEqual({ status: 404, cuerpo: { error: "No existe el equipo" } });
  });
});

// Los casos con equipos dados de alta están en index.test.ts, que los da de alta con las rutas de equipos.
describe("obtenerHistorial", () => {
  it("HU-SEG-02: un equipo que no existe da 404 «No existe el equipo», aunque tenga préstamos guardados", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar(PRESTAMOS, `${EQUIPO.id}_1`, {
      equipoId: EQUIPO.id,
      numero: 1,
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
      estado: "devuelto",
    } satisfies DocumentoPrestamo);
    expect(await obtenerHistorial(almacen, EQUIPO.id)).toEqual({ status: 404, cuerpo: { error: "No existe el equipo" } });
  });

  it("un id que no tiene forma de id de equipo da 404 «No existe el equipo»", async () => {
    expect(await obtenerHistorial(almacenEnMemoria(), "no-existe")).toEqual({ status: 404, cuerpo: { error: "No existe el equipo" } });
  });
});

describe("datosDelPrestamo", () => {
  const ANA = "ana.perez@empresa.com";

  it("sin cuerpo, sin persona o sin devolucion, o con alguna vacía, «Faltan la persona o la fecha de devolución»", () => {
    for (const cuerpo of [
      undefined,
      null,
      "texto",
      [],
      {},
      { devolucion: "2099-11-20" },
      { persona: ANA },
      { persona: "", devolucion: "2099-11-20" },
      { persona: "  ", devolucion: "2099-11-20" },
      { persona: 7, devolucion: "2099-11-20" },
      { persona: ANA, devolucion: "" },
      { persona: ANA, devolucion: null },
    ]) {
      expect(datosDelPrestamo(cuerpo)).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    }
  });

  it("con un día que no existe o que no es texto, «La fecha de devolución no es válida»", () => {
    expect(datosDelPrestamo({ persona: ANA, devolucion: "2026-02-30" })).toEqual({ error: "La fecha de devolución no es válida" });
    expect(datosDelPrestamo({ persona: ANA, devolucion: 20991120 })).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("vale una fecha futura y también una anterior a hoy", () => {
    expect(datosDelPrestamo({ persona: ANA, devolucion: "2099-11-20" })).toEqual({ persona: ANA, fecha: "2099-11-20" });
    expect(datosDelPrestamo({ persona: ANA, devolucion: "2020-01-10" })).toEqual({ persona: ANA, fecha: "2020-01-10" });
  });

  it("quita los espacios del principio y del final de la persona", () => {
    expect(datosDelPrestamo({ persona: ` ${ANA} `, devolucion: "2099-11-20" })).toEqual({ persona: ANA, fecha: "2099-11-20" });
  });
});

// Los casos con equipos dados de alta están en index.test.ts, que los da de alta con las rutas de equipos.
describe("prestarEquipo", () => {
  it("comprueba los datos antes que el equipo: un id que no existe sin persona da 400", async () => {
    const resultado = await prestarEquipo(almacenEnMemoria(), "no-existe", { devolucion: "2099-11-20" });
    expect(resultado).toEqual({ status: 400, cuerpo: { error: "Faltan la persona o la fecha de devolución" } });
  });

  it("HU-PRE-03: un equipo que no existe da 404 «No existe el equipo»", async () => {
    const resultado = await prestarEquipo(almacenEnMemoria(), "no-existe", { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(resultado).toEqual({ status: 404, cuerpo: { error: "No existe el equipo" } });
  });
});
