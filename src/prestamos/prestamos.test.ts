import { describe, expect, it } from "vitest";
import { almacenEnMemoria } from "../../lib/datos.js";
import { ErrorDePrestamos, listarEquiposConEstado, solicitarEquipo } from "./prestamos.js";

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
});
