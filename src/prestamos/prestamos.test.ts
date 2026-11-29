import { describe, expect, it } from "vitest";
import { crearServidor } from "../../app/server.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";
import { OCUPACIONES } from "./prestamos.js";

const PERSONAS: Record<string, { email: string; nombre: string }> = {
  "token-it": { email: "it@empresa.com", nombre: "IT" },
  "token-lucia": { email: "lucia.gomez@empresa.com", nombre: "Lucía" },
};

async function servidor(almacen: Almacen) {
  return crearServidor({
    googleClientId: "cliente",
    verificarToken: (token) => Promise.resolve(PERSONAS[token] ?? null),
    almacen,
    contextos: [rutasDeEquipos, rutas],
  });
}

async function darDeAlta(almacen: Almacen, nombre: string): Promise<string> {
  process.env["CORREOS_IT"] = "it@empresa.com";
  const app = await servidor(almacen);
  const respuesta = await app.inject({
    method: "POST",
    url: "/api/equipos",
    headers: { authorization: "Bearer token-it" },
    payload: { nombre },
  });
  await app.close();
  return respuesta.json<{ id: string }>().id;
}

describe("GET /api/equipos", () => {
  it("sin token recibe 401 y ningún equipo", async () => {
    const almacen = almacenEnMemoria();
    await darDeAlta(almacen, "Portátil 07");
    const app = await servidor(almacen);
    const respuesta = await app.inject("/api/equipos");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    await app.close();
  });

  it("con un token sin el correo verificado recibe 401 y ningún equipo", async () => {
    const almacen = almacenEnMemoria();
    await darDeAlta(almacen, "Portátil 07");
    // Quien verifica el token (lib/auth.ts) devuelve null si el correo no está verificado.
    const app = await servidor(almacen);
    const respuesta = await app.inject({ url: "/api/equipos", headers: { authorization: "Bearer token-sin-verificar" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    await app.close();
  });

  it.each(["token-lucia", "token-it"])("con la sesión de %s enseña la lista de equipos", async (token) => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    const app = await servidor(almacen);
    const respuesta = await app.inject({ url: "/api/equipos", headers: { authorization: `Bearer ${token}` } });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
    await app.close();
  });

  it("enseña persona y devolución solo en los equipos reservados o prestados", async () => {
    const almacen = almacenEnMemoria();
    const libre = await darDeAlta(almacen, "Portátil 07");
    const reservado = await darDeAlta(almacen, "Proyector 02");
    const prestado = await darDeAlta(almacen, "Monitor 03");
    await almacen.guardar(OCUPACIONES, reservado, {
      equipoId: reservado,
      persona: "marcos.ruiz@empresa.com",
      devolucion: "2099-11-20",
      estado: "reservado",
      prestamoId: "p1",
    });
    await almacen.guardar(OCUPACIONES, prestado, {
      equipoId: prestado,
      persona: "ana.perez@empresa.com",
      devolucion: "2099-12-01",
      estado: "prestado",
      prestamoId: "p2",
    });
    const app = await servidor(almacen);
    const respuesta = await app.inject({ url: "/api/equipos", headers: { authorization: "Bearer token-lucia" } });
    const equipos = respuesta.json<{ id: string }[]>();
    expect(equipos).toHaveLength(3);
    expect(equipos).toContainEqual({ id: libre, nombre: "Portátil 07", estado: "disponible" });
    expect(equipos).toContainEqual({
      id: reservado,
      nombre: "Proyector 02",
      estado: "reservado",
      persona: "marcos.ruiz@empresa.com",
      devolucion: "2099-11-20",
    });
    expect(equipos).toContainEqual({
      id: prestado,
      nombre: "Monitor 03",
      estado: "prestado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-12-01",
    });
    await app.close();
  });
});
