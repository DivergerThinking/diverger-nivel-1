import { describe, expect, it } from "vitest";
import { almacenEnMemoria } from "../../lib/datos.js";
import { SITUACIONES, equipoConEstado, listarEquiposConEstado, type Situacion } from "./prestamos.js";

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
