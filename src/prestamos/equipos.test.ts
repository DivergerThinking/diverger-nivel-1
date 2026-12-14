import { beforeEach, describe, expect, it } from "vitest";
import Fastify from "fastify";
import "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { PRESTAMOS_ACTIVOS } from "./equipos.js";
import { listarEquipos, rutas } from "./index.js";

// Los equipos del inventario se guardan como los guarda el contexto de equipos: un documento con id y nombre.
async function inventario(almacen: Almacen, ...equipos: { id: string; nombre: string }[]) {
  for (const equipo of equipos) await almacen.guardar("equipos", equipo.id, equipo);
}

let almacen: Almacen;
beforeEach(() => {
  almacen = almacenEnMemoria();
});

describe("listarEquipos con su estado", () => {
  it("sin préstamo activo, el equipo está disponible y sin persona ni devolución", async () => {
    await inventario(almacen, { id: "e1", nombre: "Portátil 07" });
    expect(await listarEquipos(almacen)).toEqual([{ id: "e1", nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("con préstamo activo, enseña su estado, la persona y la devolución, ordenados por nombre", async () => {
    await inventario(almacen, { id: "e1", nombre: "Portátil 07" }, { id: "e2", nombre: "Monitor 02" }, { id: "e3", nombre: "Proyector 01" });
    await almacen.guardar(PRESTAMOS_ACTIVOS, "e1", { equipoId: "e1", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    await almacen.guardar(PRESTAMOS_ACTIVOS, "e3", { equipoId: "e3", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" });
    expect(await listarEquipos(almacen)).toEqual([
      { id: "e2", nombre: "Monitor 02", estado: "disponible" },
      { id: "e1", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
      { id: "e3", nombre: "Proyector 01", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" },
    ]);
  });

  it("sin equipos devuelve la lista vacía", async () => {
    expect(await listarEquipos(almacen)).toEqual([]);
  });
});

describe("ver los equipos y su estado (HU-EQU-02)", () => {
  async function pedirEquipos() {
    const app = Fastify();
    app.decorateRequest("persona", null);
    await app.register(rutas, { almacen });
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos" });
    await app.close();
    return respuesta;
  }

  it("un equipo prestado enseña persona y devolución, y uno disponible va sin ellas", async () => {
    await inventario(almacen, { id: "e1", nombre: "Portátil 07" }, { id: "e2", nombre: "Monitor 02" });
    await almacen.guardar(PRESTAMOS_ACTIVOS, "e1", { equipoId: "e1", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await pedirEquipos();
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: "e2", nombre: "Monitor 02", estado: "disponible" },
      { id: "e1", nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("sin ningún equipo dado de alta responde 200 con la lista vacía", async () => {
    const respuesta = await pedirEquipos();
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });
});

describe("GET /api/equipos", () => {
  it("responde 200 con los equipos y su estado", async () => {
    await inventario(almacen, { id: "e1", nombre: "Portátil 07" });
    const app = Fastify();
    app.decorateRequest("persona", null);
    await app.register(rutas, { almacen });
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos" });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id: "e1", nombre: "Portátil 07", estado: "disponible" }]);
    await app.close();
  });
});
