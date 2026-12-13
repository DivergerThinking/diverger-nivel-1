import { describe, expect, it } from "vitest";
import { almacenEnMemoria } from "../../lib/datos.js";
import { crearEquipo } from "../equipos/equipos.js";
import { ESTADOS, esFechaReal, fechaDeSolicitud, hoyEnMadrid, PRESTAMOS, solicitarEquipo, type DocumentoPrestamo } from "./prestamos.js";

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
