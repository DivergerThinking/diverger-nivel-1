import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { entregarEquipo } from "./entregas.js";
import { PRESTAMOS_ACTIVOS } from "./equipos.js";
import { rutas } from "./index.js";
import { ErrorDePrestamos, HISTORIAL, solicitarEquipo, type EntradaDeHistorial } from "./solicitudes.js";

const ANA = "ana.perez@empresa.com";
const IT = "it@empresa.com";
// Un reloj fijo: la reserva se hace el 2026-12-14 y la entrega al día siguiente.
const RESERVA = new Date("2026-12-14T10:00:00Z");
const ENTREGA = new Date("2026-12-15T09:00:00Z");

let almacen: Almacen;
beforeEach(async () => {
  almacen = almacenEnMemoria();
  // Los equipos del inventario se guardan como los guarda el contexto de equipos.
  await almacen.guardar("equipos", "e1", { id: "e1", nombre: "Portátil 07" });
  await almacen.guardar("equipos", "e2", { id: "e2", nombre: "Monitor 02" });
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

describe("entregarEquipo (HU-PRE-02)", () => {
  it("el equipo reservado pasa a prestado con la persona y la devolución de la solicitud", async () => {
    await solicitarEquipo(almacen, "e1", ANA, "2099-11-20", RESERVA);
    expect(await entregarEquipo(almacen, "e1", ENTREGA)).toEqual({
      id: "e1",
      nombre: "Portátil 07",
      estado: "prestado",
      persona: ANA,
      devolucion: "2099-11-20",
    });
    expect(await almacen.obtener(PRESTAMOS_ACTIVOS, "e1")).toMatchObject({ estado: "prestado", persona: ANA, devolucion: "2099-11-20" });
  });

  it("la entrada de la reserva en el historial pasa a prestado, sin añadir otra", async () => {
    await solicitarEquipo(almacen, "e1", ANA, "2099-11-20", RESERVA);
    await entregarEquipo(almacen, "e1", ENTREGA);
    expect(await almacen.listar<EntradaDeHistorial>(HISTORIAL)).toEqual([
      { equipoId: "e1", persona: ANA, devolucion: "2099-11-20", estado: "prestado", creadoEn: RESERVA.toISOString() },
    ]);
  });

  it("una reserva sin entrada de historial enlazada se entrega y apunta su préstamo", async () => {
    await almacen.guardar(PRESTAMOS_ACTIVOS, "e1", { equipoId: "e1", estado: "reservado", persona: ANA, devolucion: "2099-11-20" });
    expect((await entregarEquipo(almacen, "e1", ENTREGA)).estado).toBe("prestado");
    expect(await almacen.listar<EntradaDeHistorial>(HISTORIAL)).toEqual([
      { equipoId: "e1", persona: ANA, devolucion: "2099-11-20", estado: "prestado", creadoEn: ENTREGA.toISOString() },
    ]);
  });

  it("el «Monitor 02» disponible responde 409 «El equipo no está reservado»", async () => {
    expect(await rechazo(entregarEquipo(almacen, "e2", ENTREGA))).toEqual({ status: 409, mensaje: "El equipo no está reservado" });
    expect(await almacen.obtener(PRESTAMOS_ACTIVOS, "e2")).toBeUndefined();
  });

  it("un equipo ya prestado responde 409 «El equipo no está reservado»", async () => {
    await solicitarEquipo(almacen, "e1", ANA, "2099-11-20", RESERVA);
    await entregarEquipo(almacen, "e1", ENTREGA);
    expect(await rechazo(entregarEquipo(almacen, "e1", ENTREGA))).toEqual({ status: 409, mensaje: "El equipo no está reservado" });
  });

  it("un equipo que no existe responde 404 «No existe el equipo»", async () => {
    expect(await rechazo(entregarEquipo(almacen, "no-existe", ENTREGA))).toEqual({ status: 404, mensaje: "No existe el equipo" });
  });
});

describe("POST /api/equipos/{id}/entrega (HU-PRE-02)", () => {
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

  const entregar = (app: FastifyInstance, id: string) => app.inject({ method: "POST", url: `/api/equipos/${id}/entrega` });

  it("con el «Portátil 07» reservado por ana.perez@empresa.com hasta el 2099-11-20, IT recibe 200 con el equipo prestado", async () => {
    await solicitarEquipo(almacen, "e1", ANA, "2099-11-20", RESERVA);
    const app = await servidor();
    const respuesta = await entregar(app, "e1");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id: "e1", nombre: "Portátil 07", estado: "prestado", persona: ANA, devolucion: "2099-11-20" });
    const lista = await app.inject({ method: "GET", url: "/api/equipos" });
    expect(lista.json()).toContainEqual({ id: "e1", nombre: "Portátil 07", estado: "prestado", persona: ANA, devolucion: "2099-11-20" });
    await app.close();
  });

  it("con el «Monitor 02» disponible recibe 409 «El equipo no está reservado»", async () => {
    const app = await servidor();
    const respuesta = await entregar(app, "e2");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    await app.close();
  });

  it("con un id de equipo que no existe recibe 404 «No existe el equipo»", async () => {
    const app = await servidor();
    const respuesta = await entregar(app, "no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
    await app.close();
  });

  it("una cuenta de IT con otras mayúsculas también entrega", async () => {
    await solicitarEquipo(almacen, "e1", ANA, "2099-11-20", RESERVA);
    const app = await servidor("IT@Empresa.com");
    expect((await entregar(app, "e1")).statusCode).toBe(200);
    await app.close();
  });

  it("la empleada ana.perez@empresa.com recibe 403 «Solo IT puede hacer esto.» y el equipo sigue reservado", async () => {
    await solicitarEquipo(almacen, "e1", ANA, "2099-11-20", RESERVA);
    const app = await servidor(ANA);
    const respuesta = await entregar(app, "e1");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener(PRESTAMOS_ACTIVOS, "e1")).toMatchObject({ estado: "reservado" });
    await app.close();
  });

  it("sin persona en la sesión recibe 403", async () => {
    const app = await servidor(null);
    const respuesta = await entregar(app, "e1");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    await app.close();
  });
});
