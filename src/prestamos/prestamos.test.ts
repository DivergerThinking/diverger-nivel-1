import { describe, expect, it } from "vitest";
import { crearServidor } from "../../app/server.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";
import { hoy, listarVencidos, OCUPACIONES, PRESTAMOS, solicitarEquipo } from "./prestamos.js";

const PERSONAS: Record<string, { email: string; nombre: string }> = {
  "token-it": { email: "it@empresa.com", nombre: "IT" },
  "token-lucia": { email: "lucia.gomez@empresa.com", nombre: "Lucía" },
  "token-marcos": { email: "marcos.ruiz@empresa.com", nombre: "Marcos" },
  "token-inventario": { email: "inventario@empresa.iam.gserviceaccount.com", nombre: "Inventario" },
};

const CUENTA_DE_SERVICIO = "inventario@empresa.iam.gserviceaccount.com";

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
    expect(await almacen.obtener(OCUPACIONES, id)).toMatchObject({ estado: "reservado", persona: "marcos.ruiz@empresa.com" });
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

  it("un préstamo con devolución hoy no está vencido, y sí al día siguiente", async () => {
    const almacen = almacenEnMemoria();
    const antiguo = await darDeAlta(almacen, "Monitor 03");
    const delDia = await darDeAlta(almacen, "Proyector 02");
    await ocupar(almacen, antiguo, "prestado", "ana.perez@empresa.com", "2099-11-10");
    await ocupar(almacen, delDia, "prestado", "marcos.ruiz@empresa.com", "2099-11-29");
    expect(await listarVencidos(almacen, "2099-11-29")).toEqual([
      { id: antiguo, nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2099-11-10" },
    ]);
    expect(await listarVencidos(almacen, "2099-11-30")).toHaveLength(2);
  });
});

describe("POST /api/equipos/{id}/solicitud", () => {
  const lucia = { authorization: "Bearer token-lucia" };

  it("reserva un equipo disponible a nombre del token y guarda la ocupación y el préstamo", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: lucia, payload: { devolucion: "2099-11-20" } });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "reservado", persona: "lucia.gomez@empresa.com", devolucion: "2099-11-20" });
    const ocupacion = await almacen.obtener<{ estado: string; persona: string; prestamoId: string }>(OCUPACIONES, id);
    expect(ocupacion).toMatchObject({ estado: "reservado", persona: "lucia.gomez@empresa.com" });
    const prestamos = await almacen.listar<{ equipoId: string; estado: string }>(PRESTAMOS);
    expect(prestamos).toHaveLength(1);
    expect(prestamos[0]).toMatchObject({ equipoId: id, estado: "reservado", devolucion: "2099-11-20" });
    const lista = await app.inject({ url: "/api/equipos", headers: lucia });
    expect(lista.json()).toEqual([{ id, nombre: "Portátil 07", estado: "reservado", persona: "lucia.gomez@empresa.com", devolucion: "2099-11-20" }]);
    await app.close();
  });

  it("la persona es la del token aunque la petición lleve otra", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "POST",
      url: `/api/equipos/${id}/solicitud`,
      headers: lucia,
      payload: { devolucion: "2099-11-20", persona: "otra@empresa.com" },
    });
    expect(respuesta.json<{ persona: string }>().persona).toBe("lucia.gomez@empresa.com");
    await app.close();
  });

  it.each([
    ["reservado", "Proyector 02", "marcos.ruiz@empresa.com"],
    ["prestado", "Monitor 03", "ana.perez@empresa.com"],
  ] as const)("recibe 409 si el equipo está %s y no cambia nada", async (estado, nombre, persona) => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, nombre);
    await ocupar(almacen, id, estado, persona, "2099-11-20");
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: lucia, payload: { devolucion: "2099-12-01" } });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.obtener(OCUPACIONES, id)).toMatchObject({ estado, persona, devolucion: "2099-11-20" });
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(0);
    await app.close();
  });

  it("recibe 404 si el equipo no existe y no crea ninguna reserva", async () => {
    const almacen = almacenEnMemoria();
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/no-existe/solicitud", headers: lucia, payload: { devolucion: "2099-11-20" } });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
    expect(await almacen.listar(OCUPACIONES)).toHaveLength(0);
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(0);
    await app.close();
  });

  it("sin token recibe 401", async () => {
    const app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/e1/solicitud", payload: { devolucion: "2099-11-20" } });
    expect(respuesta.statusCode).toBe(401);
    await app.close();
  });

  it.each([
    ["sin cuerpo", undefined, "Falta la fecha de devolución"],
    ["sin fecha", {}, "Falta la fecha de devolución"],
    ["con la fecha vacía", { devolucion: "" }, "Falta la fecha de devolución"],
    ["con otro formato", { devolucion: "20/11/2099" }, "La fecha de devolución no es válida"],
    ["con una fecha que no existe", { devolucion: "2099-02-30" }, "La fecha de devolución no es válida"],
    ["con un número", { devolucion: 20991120 }, "La fecha de devolución no es válida"],
    ["con una fecha pasada", { devolucion: "2020-11-20" }, "La fecha de devolución ya ha pasado"],
  ])("recibe 400 %s y el equipo sigue disponible", async (_caso, payload, mensaje) => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: lucia, ...(payload ? { payload } : {}) });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: mensaje });
    expect(await almacen.listar(OCUPACIONES)).toHaveLength(0);
    await app.close();
  });

  it("de dos peticiones a la vez sobre el mismo equipo una sale bien y la otra recibe 409", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    const app = await servidor(almacen);
    const pedir = () => app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: lucia, payload: { devolucion: "2099-11-20" } });
    const estados = (await Promise.all([pedir(), pedir()])).map((r) => r.statusCode).sort();
    expect(estados).toEqual([201, 409]);
    await app.close();
  });
});

describe("POST /api/equipos/{id}/prestamo", () => {
  const it_ = { authorization: "Bearer token-it" };
  const prestar = (app: Awaited<ReturnType<typeof servidor>>, id: string, payload?: unknown, headers = it_) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, headers, ...(payload ? { payload } : {}) });

  it("presta un equipo disponible y guarda la ocupación y el préstamo", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Monitor 03");
    const app = await servidor(almacen);
    const respuesta = await prestar(app, id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(await almacen.obtener(OCUPACIONES, id)).toMatchObject({ estado: "prestado", persona: "ana.perez@empresa.com" });
    expect(await almacen.listar(PRESTAMOS)).toMatchObject([{ equipoId: id, estado: "prestado", devolucion: "2099-11-20" }]);
    await app.close();
  });

  it("acepta una devolución pasada y el equipo aparece entre los vencidos", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Proyector 02");
    const app = await servidor(almacen);
    const respuesta = await prestar(app, id, { persona: "ana.perez@empresa.com", devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(201);
    const vencidos = await app.inject({ url: "/api/prestamos/vencidos", headers: it_ });
    expect(vencidos.json()).toEqual([{ id, nombre: "Proyector 02", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" }]);
    await app.close();
  });

  it.each([
    ["sin persona", { devolucion: "2099-11-20" }, "Faltan la persona o la fecha de devolución"],
    ["sin fecha", { persona: "ana.perez@empresa.com" }, "Faltan la persona o la fecha de devolución"],
    ["con la persona vacía", { persona: "", devolucion: "2099-11-20" }, "Faltan la persona o la fecha de devolución"],
    ["con una fecha que no existe", { persona: "ana.perez@empresa.com", devolucion: "2026-02-30" }, "La fecha de devolución no es válida"],
    ["con otro formato", { persona: "ana.perez@empresa.com", devolucion: "20/11/2099" }, "La fecha de devolución no es válida"],
    ["con una persona que no es texto", { persona: 7, devolucion: "2099-11-20" }, "La fecha de devolución no es válida"],
  ])("recibe 400 %s y el equipo sigue disponible", async (_caso, payload, mensaje) => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Monitor 03");
    const app = await servidor(almacen);
    const respuesta = await prestar(app, id, payload);
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: mensaje });
    expect(await almacen.listar(OCUPACIONES)).toHaveLength(0);
    await app.close();
  });

  it("recibe 400 sin cuerpo", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Monitor 03");
    const app = await servidor(almacen);
    const respuesta = await prestar(app, id);
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    await app.close();
  });

  it.each(["reservado", "prestado"] as const)("recibe 409 si el equipo está %s y no cambia nada", async (estado) => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    await ocupar(almacen, id, estado, "lucia.gomez@empresa.com", "2099-11-20");
    const app = await servidor(almacen);
    const respuesta = await prestar(app, id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.obtener(OCUPACIONES, id)).toMatchObject({ estado, persona: "lucia.gomez@empresa.com" });
    await app.close();
  });

  it("recibe 404 si el equipo no existe", async () => {
    const almacen = almacenEnMemoria();
    const app = await servidor(almacen);
    const respuesta = await prestar(app, "no-existe", { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
    expect(await almacen.listar(OCUPACIONES)).toHaveLength(0);
    await app.close();
  });

  it("una empleada recibe 403 y el equipo sigue disponible", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Monitor 03");
    const app = await servidor(almacen);
    const respuesta = await prestar(app, id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, { authorization: "Bearer token-lucia" });
    expect(respuesta.statusCode).toBe(403);
    expect(await almacen.listar(OCUPACIONES)).toHaveLength(0);
    await app.close();
  });
});

describe("peticiones simultáneas sobre el mismo equipo (HU-SOL-04)", () => {
  const cuerpo = { devolucion: "2099-11-20" };

  it("dos solicitudes de personas distintas: una recibe 201, la otra 409, y el equipo queda a nombre de una sola", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    const app = await servidor(almacen);
    const pedir = (token: string) =>
      app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: `Bearer ${token}` }, payload: cuerpo });
    const respuestas = await Promise.all([pedir("token-lucia"), pedir("token-marcos")]);
    expect(respuestas.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    const rechazada = respuestas.find((r) => r.statusCode === 409);
    expect(rechazada?.json()).toEqual({ error: "El equipo no está disponible" });
    const ganadora = respuestas.find((r) => r.statusCode === 201)?.json<{ persona: string }>().persona;
    expect(await almacen.listar(OCUPACIONES)).toMatchObject([{ equipoId: id, estado: "reservado", persona: ganadora }]);
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
    await app.close();
  });

  it("una solicitud y un préstamo en el mostrador a la vez: una recibe 201, el otro 409, y la lista muestra una sola persona", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Monitor 03");
    const app = await servidor(almacen);
    const solicitar = () =>
      app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: "Bearer token-lucia" }, payload: cuerpo });
    const prestar = () =>
      app.inject({
        method: "POST",
        url: `/api/equipos/${id}/prestamo`,
        headers: { authorization: "Bearer token-it" },
        payload: { persona: "ana.perez@empresa.com", ...cuerpo },
      });
    const respuestas = await Promise.all([solicitar(), prestar()]);
    expect(respuestas.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
    const lista = await app.inject({ url: "/api/equipos", headers: { authorization: "Bearer token-it" } });
    const equipos = lista.json<{ nombre: string; persona?: string }[]>();
    const monitor = equipos.filter((equipo) => equipo.nombre === "Monitor 03");
    expect(monitor).toHaveLength(1);
    expect(["lucia.gomez@empresa.com", "ana.perez@empresa.com"]).toContain(monitor[0]?.persona);
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
    await app.close();
  });
});

describe("solicitarEquipo con el reloj fijado", () => {
  it("acepta la fecha de hoy en Madrid y rechaza la de ayer", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    // 23:30 UTC del 9 de junio es ya el 10 en Madrid (UTC+2).
    const ahora = new Date("2099-06-09T23:30:00Z");
    expect(hoy(ahora)).toBe("2099-06-10");
    expect(await solicitarEquipo(almacen, id, "lucia.gomez@empresa.com", "2099-06-09", ahora)).toEqual({
      ok: false,
      status: 400,
      error: "La fecha de devolución ya ha pasado",
    });
    const hoyMismo = await solicitarEquipo(almacen, id, "lucia.gomez@empresa.com", "2099-06-10", ahora);
    expect(hoyMismo.ok).toBe(true);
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

describe("cuenta de servicio del inventario de IT (HU-ACC-03)", () => {
  async function conCuentaEnLaListaDeIt(almacen: Almacen, nombre: string): Promise<string> {
    const id = await darDeAlta(almacen, nombre);
    process.env["CORREOS_IT"] = `it@empresa.com,${CUENTA_DE_SERVICIO}`;
    return id;
  }

  it("recibe 200 con la lista de préstamos vencidos", async () => {
    const almacen = almacenEnMemoria();
    const id = await conCuentaEnLaListaDeIt(almacen, "Monitor 03");
    await ocupar(almacen, id, "prestado", "ana.perez@empresa.com", "2020-11-20");
    const app = await servidor(almacen);
    const respuesta = await app.inject({ url: "/api/prestamos/vencidos", headers: { authorization: "Bearer token-inventario" } });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" }]);
    await app.close();
  });

  it("solicita un equipo disponible y queda reservado a su nombre", async () => {
    const almacen = almacenEnMemoria();
    const id = await conCuentaEnLaListaDeIt(almacen, "Monitor 03");
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "POST",
      url: `/api/equipos/${id}/solicitud`,
      headers: { authorization: "Bearer token-inventario" },
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({
      id,
      nombre: "Monitor 03",
      estado: "reservado",
      persona: CUENTA_DE_SERVICIO,
      devolucion: "2099-11-20",
    });
    await app.close();
  });

  it("con un token emitido para otro cliente OAuth recibe 401 y ningún equipo", async () => {
    const almacen = almacenEnMemoria();
    await conCuentaEnLaListaDeIt(almacen, "Monitor 03");
    // Quien verifica el token (lib/auth.ts) devuelve null si la audiencia no es la del cliente de la aplicación.
    const app = await servidor(almacen);
    const respuesta = await app.inject({ url: "/api/equipos", headers: { authorization: "Bearer token-de-otro-cliente" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    await app.close();
  });
});

describe("GET /api/equipos/{id}/historial (HU-SEG-02)", () => {
  const ti = { authorization: "Bearer token-it" };
  const historial = (app: Awaited<ReturnType<typeof servidor>>, id: string, headers = ti) =>
    app.inject({ url: `/api/equipos/${id}/historial`, headers });
  const prestamo = (equipoId: string, persona: string, devolucion: string, estado: string, creado: string) => ({
    equipoId,
    persona,
    devolucion,
    estado,
    creado,
  });

  it("enseña primero el préstamo en curso y después el devuelto", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    await almacen.guardar(PRESTAMOS, "p1", prestamo(id, "ana.perez@empresa.com", "2020-10-15", "devuelto", "2020-10-01T09:00:00.000Z"));
    await almacen.guardar(PRESTAMOS, "p2", prestamo(id, "lucia.gomez@empresa.com", "2099-11-20", "prestado", "2020-11-01T09:00:00.000Z"));
    await almacen.guardar(OCUPACIONES, id, { equipoId: id, persona: "lucia.gomez@empresa.com", devolucion: "2099-11-20", estado: "prestado", prestamoId: "p2" });
    const app = await servidor(almacen);
    const respuesta = await historial(app, id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: "lucia.gomez@empresa.com", devolucion: "2099-11-20", estado: "prestado" },
      { persona: "ana.perez@empresa.com", devolucion: "2020-10-15", estado: "devuelto" },
    ]);
    await app.close();
  });

  it("enseña un solo préstamo reservado cuando solo hay ocupación, sin préstamos anteriores", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Proyector 02");
    await ocupar(almacen, id, "reservado", "marcos.ruiz@empresa.com", "2099-11-20");
    const app = await servidor(almacen);
    const respuesta = await historial(app, id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ persona: "marcos.ruiz@empresa.com", devolucion: "2099-11-20", estado: "reservado" }]);
    await app.close();
  });

  it("ordena los devueltos del más reciente al más antiguo y no mezcla los de otro equipo", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Monitor 03");
    const otro = await darDeAlta(almacen, "Cámara 01");
    await almacen.guardar(PRESTAMOS, "a", prestamo(id, "ana.perez@empresa.com", "2020-01-10", "devuelto", "2020-01-01T09:00:00.000Z"));
    await almacen.guardar(PRESTAMOS, "b", prestamo(id, "marcos.ruiz@empresa.com", "2020-03-10", "devuelto", "2020-03-01T09:00:00.000Z"));
    await almacen.guardar(PRESTAMOS, "c", prestamo(otro, "lucia.gomez@empresa.com", "2020-02-10", "devuelto", "2020-02-01T09:00:00.000Z"));
    const app = await servidor(almacen);
    const respuesta = await historial(app, id);
    expect(respuesta.json()).toEqual([
      { persona: "marcos.ruiz@empresa.com", devolucion: "2020-03-10", estado: "devuelto" },
      { persona: "ana.perez@empresa.com", devolucion: "2020-01-10", estado: "devuelto" },
    ]);
    await app.close();
  });

  it("un equipo sin préstamos tiene el historial vacío", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    const app = await servidor(almacen);
    const respuesta = await historial(app, id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
    await app.close();
  });

  it("recibe 404 si el equipo no existe", async () => {
    const app = await servidor(almacenEnMemoria());
    const respuesta = await historial(app, "no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
    await app.close();
  });

  it("una empleada recibe 403 y sin token recibe 401", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    const app = await servidor(almacen);
    const empleada = await historial(app, id, { authorization: "Bearer token-lucia" });
    expect(empleada.statusCode).toBe(403);
    expect(empleada.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await app.inject({ url: `/api/equipos/${id}/historial` })).statusCode).toBe(401);
    await app.close();
  });

  it("recorre solicitud, entrega y devolución y el préstamo pasa de reservado a prestado y a devuelto", async () => {
    const almacen = almacenEnMemoria();
    const id = await darDeAlta(almacen, "Portátil 07");
    const app = await servidor(almacen);
    await app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: "Bearer token-lucia" }, payload: { devolucion: "2099-11-20" } });
    expect((await historial(app, id)).json()).toEqual([{ persona: "lucia.gomez@empresa.com", devolucion: "2099-11-20", estado: "reservado" }]);
    await app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: ti });
    expect((await historial(app, id)).json()).toEqual([{ persona: "lucia.gomez@empresa.com", devolucion: "2099-11-20", estado: "prestado" }]);
    await app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: ti });
    expect((await historial(app, id)).json()).toEqual([{ persona: "lucia.gomez@empresa.com", devolucion: "2099-11-20", estado: "devuelto" }]);
    await app.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, headers: ti, payload: { persona: "ana.perez@empresa.com", devolucion: "2099-12-01" } });
    expect((await historial(app, id)).json()).toEqual([
      { persona: "ana.perez@empresa.com", devolucion: "2099-12-01", estado: "prestado" },
      { persona: "lucia.gomez@empresa.com", devolucion: "2099-11-20", estado: "devuelto" },
    ]);
    await app.close();
  });
});
