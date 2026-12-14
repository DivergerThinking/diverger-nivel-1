import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { PRESTAMOS_ACTIVOS } from "./equipos.js";
import { rutas } from "./index.js";
import { prestarEquipo } from "./mostrador.js";
import { ErrorDePrestamos, HISTORIAL, solicitarEquipo, type EntradaDeHistorial } from "./solicitudes.js";

const ANA = "ana.perez@empresa.com";
const LUIS = "luis.gomez@empresa.com";
const IT = "it@empresa.com";
// Un reloj fijo: hoy es el 2026-12-14 en Madrid.
const AHORA = new Date("2026-12-14T10:00:00Z");

let almacen: Almacen;
beforeEach(async () => {
  almacen = almacenEnMemoria();
  // Los equipos del inventario se guardan como los guarda el contexto de equipos.
  await almacen.guardar("equipos", "e1", { id: "e1", nombre: "Portátil 07" });
});

async function rechazo(promesa: Promise<unknown>): Promise<{ status: number; mensaje: string }> {
  try {
    await promesa;
  } catch (error) {
    if (error instanceof ErrorDePrestamos) return { status: error.status, mensaje: error.message };
    throw error;
  }
  throw new Error("Se esperaba un error");
}

describe("prestarEquipo (HU-PRE-03)", () => {
  it("el equipo disponible pasa a prestado a la persona, también con una devolución anterior a hoy", async () => {
    expect(await prestarEquipo(almacen, "e1", ANA, "2026-12-10", AHORA)).toEqual({
      id: "e1",
      nombre: "Portátil 07",
      estado: "prestado",
      persona: ANA,
      devolucion: "2026-12-10",
    });
    expect(await almacen.obtener(PRESTAMOS_ACTIVOS, "e1")).toMatchObject({ estado: "prestado", persona: ANA, devolucion: "2026-12-10" });
  });

  it("apunta el préstamo en el historial", async () => {
    await prestarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA);
    expect(await almacen.listar<EntradaDeHistorial>(HISTORIAL)).toEqual([
      { equipoId: "e1", persona: ANA, devolucion: "2099-11-20", estado: "prestado", creadoEn: AHORA.toISOString() },
    ]);
  });

  it("un equipo reservado responde 409 «El equipo no está disponible» y sigue reservado", async () => {
    await solicitarEquipo(almacen, "e1", LUIS, "2099-11-20", AHORA);
    expect(await rechazo(prestarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA))).toEqual({ status: 409, mensaje: "El equipo no está disponible" });
    expect(await almacen.obtener(PRESTAMOS_ACTIVOS, "e1")).toMatchObject({ estado: "reservado", persona: LUIS });
  });

  it("un equipo ya prestado responde 409 «El equipo no está disponible»", async () => {
    await prestarEquipo(almacen, "e1", LUIS, "2099-11-20", AHORA);
    expect(await rechazo(prestarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA))).toEqual({ status: 409, mensaje: "El equipo no está disponible" });
  });

  it.each([
    { caso: "sin persona", persona: undefined, devolucion: "2099-11-20" },
    { caso: "con la persona vacía", persona: " ", devolucion: "2099-11-20" },
    { caso: "sin fecha", persona: ANA, devolucion: undefined },
    { caso: "con la fecha vacía", persona: ANA, devolucion: "" },
    { caso: "con una persona que no es texto", persona: 7, devolucion: "2099-11-20" },
  ])("$caso responde 400 «Faltan la persona o la fecha de devolución»", async ({ persona, devolucion }) => {
    expect(await rechazo(prestarEquipo(almacen, "e1", persona, devolucion, AHORA))).toEqual({
      status: 400,
      mensaje: "Faltan la persona o la fecha de devolución",
    });
    expect(await almacen.obtener(PRESTAMOS_ACTIVOS, "e1")).toBeUndefined();
  });

  it.each(["2026-02-30", "20-11-2099", "mañana"])("con la fecha «%s» responde 400 «La fecha de devolución no es válida»", async (fecha) => {
    expect(await rechazo(prestarEquipo(almacen, "e1", ANA, fecha, AHORA))).toEqual({ status: 400, mensaje: "La fecha de devolución no es válida" });
  });

  it("un equipo que no existe responde 404 «No existe el equipo»", async () => {
    expect(await rechazo(prestarEquipo(almacen, "no-existe", ANA, "2099-11-20", AHORA))).toEqual({ status: 404, mensaje: "No existe el equipo" });
  });
});

describe("POST /api/equipos/{id}/prestamo (HU-PRE-03)", () => {
  beforeEach(() => {
    vi.stubEnv("CORREOS_IT", IT);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  async function servidor(email: string | null = IT): Promise<FastifyInstance> {
    const app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      request.persona = email ? { email, nombre: email } : null;
      hecho();
    });
    await app.register(rutas, { almacen });
    return app;
  }

  const prestar = (app: FastifyInstance, id: string, cuerpo: object) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, payload: cuerpo });

  it("con el «Portátil 07» disponible, IT recibe 201 con el equipo prestado a ana.perez@empresa.com hasta el 2026-12-10", async () => {
    const app = await servidor();
    const respuesta = await prestar(app, "e1", { persona: ANA, devolucion: "2026-12-10" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id: "e1", nombre: "Portátil 07", estado: "prestado", persona: ANA, devolucion: "2026-12-10" });
    const lista = await app.inject({ method: "GET", url: "/api/equipos" });
    expect(lista.json()).toContainEqual({ id: "e1", nombre: "Portátil 07", estado: "prestado", persona: ANA, devolucion: "2026-12-10" });
    await app.close();
  });

  it("con el «Portátil 07» reservado por luis.gomez@empresa.com recibe 409 «El equipo no está disponible»", async () => {
    await solicitarEquipo(almacen, "e1", LUIS, "2099-11-20", AHORA);
    const app = await servidor();
    const respuesta = await prestar(app, "e1", { persona: ANA, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    await app.close();
  });

  it("sin persona recibe 400 «Faltan la persona o la fecha de devolución»", async () => {
    const app = await servidor();
    const respuesta = await prestar(app, "e1", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    await app.close();
  });

  it("sin cuerpo recibe 400 «Faltan la persona o la fecha de devolución»", async () => {
    const app = await servidor();
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/e1/prestamo" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    await app.close();
  });

  it("con la devolución 2026-02-30 recibe 400 «La fecha de devolución no es válida»", async () => {
    const app = await servidor();
    const respuesta = await prestar(app, "e1", { persona: ANA, devolucion: "2026-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    await app.close();
  });

  it("con un id de equipo que no existe recibe 404 «No existe el equipo»", async () => {
    const app = await servidor();
    const respuesta = await prestar(app, "no-existe", { persona: ANA, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
    await app.close();
  });

  it("una solicitud de una empleada y un préstamo de IT a la vez: uno recibe 201 y el otro 409 «El equipo no está disponible»", async () => {
    const tecnico = await servidor();
    const luis = await servidor(LUIS);
    const respuestas = await Promise.all([
      prestar(tecnico, "e1", { persona: ANA, devolucion: "2099-11-20" }),
      luis.inject({ method: "POST", url: "/api/equipos/e1/solicitud", payload: { devolucion: "2099-11-20" } }),
    ]);
    expect(respuestas.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.listar(PRESTAMOS_ACTIVOS)).toHaveLength(1);
    expect(await almacen.listar(HISTORIAL)).toHaveLength(1);
    await Promise.all([tecnico.close(), luis.close()]);
  });

  it("la empleada ana.perez@empresa.com recibe 403 «Solo IT puede hacer esto.» y el equipo sigue disponible", async () => {
    const app = await servidor(ANA);
    const respuesta = await prestar(app, "e1", { persona: ANA, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener(PRESTAMOS_ACTIVOS, "e1")).toBeUndefined();
    await app.close();
  });
});
