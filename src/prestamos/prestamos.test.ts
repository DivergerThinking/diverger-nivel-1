import { describe, expect, it } from "vitest";
import { almacenEnMemoria } from "../../lib/datos.js";
import { listarEquiposConEstado } from "./prestamos.js";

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
