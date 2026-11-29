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

async function ocupar(almacen: Almacen, equipoId: string, estado: "reservado" | "prestado", persona: string, devolucion: string) {
  await almacen.guardar(OCUPACIONES, equipoId, { equipoId, persona, devolucion, estado, prestamoId: `p-${equipoId}` });
}

const SOLO_IT = { error: "Solo IT puede hacer esto." };

describe("operaciones «Solo IT»", () => {
  it("una empleada recibe 403 al entregar un equipo reservado, que sigue reservado", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    await ocupar(almacen, id, "reservado", "lucia.gomez@empresa.com", "2099-11-20");
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: { authorization: "Bearer token-lucia" } });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual(SOLO_IT);
    expect((await almacen.obtener<{ estado: string }>(OCUPACIONES, id))?.estado).toBe("reservado");
    await app.close();
  });

  it("una empleada recibe 403 al apuntar la devolución de un equipo prestado, que sigue prestado", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Monitor 03");
    await ocupar(almacen, id, "prestado", "lucia.gomez@empresa.com", "2099-11-20");
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: { authorization: "Bearer token-lucia" } });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual(SOLO_IT);
    expect((await almacen.obtener<{ estado: string }>(OCUPACIONES, id))?.estado).toBe("prestado");
    await app.close();
  });

  it.each([
    ["POST", "/api/equipos/e1/prestamo"],
    ["GET", "/api/prestamos/vencidos"],
    ["GET", "/api/equipos/e1/historial"],
  ] as const)("una empleada recibe 403 en %s %s", async (method, url) => {
    const app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ method, url, headers: { authorization: "Bearer token-lucia" } });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual(SOLO_IT);
    await app.close();
  });

  it("sin token recibe 401 en las operaciones de IT", async () => {
    const app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/e1/entrega" });
    expect(respuesta.statusCode).toBe(401);
    await app.close();
  });

  it("IT entrega un equipo reservado y queda prestado con la misma persona y devolución", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    await ocupar(almacen, id, "reservado", "lucia.gomez@empresa.com", "2099-11-20");
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: { authorization: "Bearer token-it" } });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "prestado", persona: "lucia.gomez@empresa.com", devolucion: "2099-11-20" });
    await app.close();
  });

  it("IT recibe 409 al entregar un equipo que no está reservado y 404 si no existe", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    const app = await servidor(almacen);
    const headers = { authorization: "Bearer token-it" };
    const noReservado = await app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers });
    expect(noReservado.statusCode).toBe(409);
    expect(noReservado.json()).toEqual({ error: "El equipo no está reservado" });
    const noExiste = await app.inject({ method: "POST", url: "/api/equipos/nada/entrega", headers });
    expect(noExiste.statusCode).toBe(404);
    expect(noExiste.json()).toEqual({ error: "No existe el equipo" });
    await app.close();
  });

  it("IT apunta la devolución de un equipo prestado y queda disponible", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Monitor 03");
    await ocupar(almacen, id, "prestado", "marcos.ruiz@empresa.com", "2099-11-20");
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: { authorization: "Bearer token-it" } });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Monitor 03", estado: "disponible" });
    expect(await almacen.obtener(OCUPACIONES, id)).toBeUndefined();
    await app.close();
  });

  it("IT recibe 409 al devolver un equipo que no está prestado y 404 si no existe", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Monitor 03");
    await ocupar(almacen, id, "reservado", "marcos.ruiz@empresa.com", "2099-11-20");
    const app = await servidor(almacen);
    const headers = { authorization: "Bearer token-it" };
    const noPrestado = await app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers });
    expect(noPrestado.statusCode).toBe(409);
    expect(noPrestado.json()).toEqual({ error: "El equipo no está prestado" });
    const noExiste = await app.inject({ method: "POST", url: "/api/equipos/nada/devolucion", headers });
    expect(noExiste.statusCode).toBe(404);
    await app.close();
  });

  it("IT ve los préstamos vencidos, del más antiguo al más reciente", async () => {
    const almacen = almacenEnMemoria();
    const reciente = await darDeAlta(almacen, "Monitor 03");
    const antiguo = await darDeAlta(almacen, "Portátil 07");
    const vigente = await darDeAlta(almacen, "Proyector 02");
    const reservado = await darDeAlta(almacen, "Cámara 01");
    await ocupar(almacen, reciente, "prestado", "ana.perez@empresa.com", "2020-06-01");
    await ocupar(almacen, antiguo, "prestado", "marcos.ruiz@empresa.com", "2020-01-01");
    await ocupar(almacen, vigente, "prestado", "lucia.gomez@empresa.com", "2099-01-01");
    await ocupar(almacen, reservado, "reservado", "lucia.gomez@empresa.com", "2020-01-01");
    const app = await servidor(almacen);
    const respuesta = await app.inject({ url: "/api/prestamos/vencidos", headers: { authorization: "Bearer token-it" } });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: antiguo, nombre: "Portátil 07", persona: "marcos.ruiz@empresa.com", devolucion: "2020-01-01" },
      { id: reciente, nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-06-01" },
    ]);
    await app.close();
  });
});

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
