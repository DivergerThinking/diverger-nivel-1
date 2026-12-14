import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { registrarDevolucion } from "./devoluciones.js";
import { entregarEquipo } from "./entregas.js";
import { PRESTAMOS_ACTIVOS } from "./equipos.js";
import { rutas } from "./index.js";
import { prestarEquipo } from "./mostrador.js";
import { ErrorDePrestamos, HISTORIAL, solicitarEquipo, type EntradaDeHistorial } from "./solicitudes.js";

const ANA = "ana.perez@empresa.com";
const LUIS = "luis.gomez@empresa.com";
const IT = "it@empresa.com";
// Un reloj fijo para las reservas y los préstamos de partida.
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

describe("registrarDevolucion (HU-PRE-04)", () => {
  it("el equipo prestado vuelve a disponible sin persona ni devolución", async () => {
    await prestarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA);
    expect(await registrarDevolucion(almacen, "e1")).toEqual({ id: "e1", nombre: "Portátil 07", estado: "disponible" });
    expect(await almacen.obtener(PRESTAMOS_ACTIVOS, "e1")).toBeUndefined();
  });

  it("la entrada del historial del préstamo queda como devuelta", async () => {
    await prestarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA);
    await registrarDevolucion(almacen, "e1");
    expect(await almacen.listar<EntradaDeHistorial>(HISTORIAL)).toEqual([
      { equipoId: "e1", persona: ANA, devolucion: "2099-11-20", estado: "devuelto", creadoEn: AHORA.toISOString() },
    ]);
  });

  it("también devuelve un equipo reservado que IT ya entregó", async () => {
    await solicitarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA);
    await entregarEquipo(almacen, "e1", AHORA);
    expect(await registrarDevolucion(almacen, "e1")).toEqual({ id: "e1", nombre: "Portátil 07", estado: "disponible" });
    expect(await almacen.listar<EntradaDeHistorial>(HISTORIAL)).toMatchObject([{ estado: "devuelto" }]);
  });

  it("devuelto, el equipo se puede volver a prestar", async () => {
    await prestarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA);
    await registrarDevolucion(almacen, "e1");
    expect(await prestarEquipo(almacen, "e1", LUIS, "2099-12-01", AHORA)).toMatchObject({ estado: "prestado", persona: LUIS });
  });

  it("un equipo reservado y aún no entregado responde 409 «El equipo no está prestado» y sigue reservado", async () => {
    await solicitarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA);
    expect(await rechazo(registrarDevolucion(almacen, "e1"))).toEqual({ status: 409, mensaje: "El equipo no está prestado" });
    expect(await almacen.obtener(PRESTAMOS_ACTIVOS, "e1")).toMatchObject({ estado: "reservado", persona: ANA });
  });

  it("un equipo disponible responde 409 «El equipo no está prestado»", async () => {
    expect(await rechazo(registrarDevolucion(almacen, "e1"))).toEqual({ status: 409, mensaje: "El equipo no está prestado" });
  });

  it("un equipo que no existe responde 404 «No existe el equipo»", async () => {
    expect(await rechazo(registrarDevolucion(almacen, "no-existe"))).toEqual({ status: 404, mensaje: "No existe el equipo" });
  });
});

describe("POST /api/equipos/{id}/devolucion (HU-PRE-04)", () => {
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

  const devolver = (app: FastifyInstance, id: string) => app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion` });

  it("con el «Portátil 07» prestado a ana.perez@empresa.com, IT recibe 200 con el equipo disponible sin persona ni devolución", async () => {
    await prestarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA);
    const app = await servidor();
    const respuesta = await devolver(app, "e1");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id: "e1", nombre: "Portátil 07", estado: "disponible" });
    const lista = await app.inject({ method: "GET", url: "/api/equipos" });
    expect(lista.json()).toContainEqual({ id: "e1", nombre: "Portátil 07", estado: "disponible" });
    await app.close();
  });

  it("con el «Portátil 07» reservado y aún no entregado recibe 409 «El equipo no está prestado»", async () => {
    await solicitarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA);
    const app = await servidor();
    const respuesta = await devolver(app, "e1");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
    await app.close();
  });

  it("con un id de equipo que no existe recibe 404 «No existe el equipo»", async () => {
    const app = await servidor();
    const respuesta = await devolver(app, "no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
    await app.close();
  });

  it("dos devoluciones a la vez del mismo equipo: una recibe 200 y la otra 409 «El equipo no está prestado»", async () => {
    await prestarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA);
    const app = await servidor();
    const respuestas = await Promise.all([devolver(app, "e1"), devolver(app, "e1")]);
    expect(respuestas.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está prestado" });
    await app.close();
  });

  it("la empleada ana.perez@empresa.com recibe 403 «Solo IT puede hacer esto.» y el equipo sigue prestado", async () => {
    await prestarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA);
    const app = await servidor(ANA);
    const respuesta = await devolver(app, "e1");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener(PRESTAMOS_ACTIVOS, "e1")).toMatchObject({ estado: "prestado", persona: ANA });
    await app.close();
  });
});
