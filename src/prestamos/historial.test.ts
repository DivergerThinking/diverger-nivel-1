import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { registrarDevolucion } from "./devoluciones.js";
import { entregarEquipo } from "./entregas.js";
import { listarHistorial } from "./historial.js";
import { rutas } from "./index.js";
import { prestarEquipo } from "./mostrador.js";
import { ErrorDePrestamos, solicitarEquipo } from "./solicitudes.js";

const ANA = "ana.perez@empresa.com";
const LUIS = "luis.gomez@empresa.com";
const IT = "it@empresa.com";
// Relojes fijos: el préstamo de Luis es anterior a la reserva de Ana.
const ANTES = new Date("2026-12-01T10:00:00Z");
const DESPUES = new Date("2026-12-14T10:00:00Z");

let almacen: Almacen;
beforeEach(async () => {
  almacen = almacenEnMemoria();
  // Los equipos del inventario se guardan como los guarda el contexto de equipos.
  await almacen.guardar("equipos", "e1", { id: "e1", nombre: "Portátil 07" });
  await almacen.guardar("equipos", "e2", { id: "e2", nombre: "Monitor 02" });
});

/** El «Portátil 07» devuelto por Luis y ahora reservado por Ana. */
async function devueltoPorLuisYReservadoPorAna() {
  await prestarEquipo(almacen, "e1", LUIS, "2099-11-01", ANTES);
  await registrarDevolucion(almacen, "e1");
  await solicitarEquipo(almacen, "e1", ANA, "2099-11-20", DESPUES);
}

async function rechazo(promesa: Promise<unknown>): Promise<{ status: number; mensaje: string }> {
  try {
    await promesa;
  } catch (error) {
    if (error instanceof ErrorDePrestamos) return { status: error.status, mensaje: error.message };
    throw error;
  }
  throw new Error("Se esperaba un error");
}

describe("listarHistorial (HU-EQU-03)", () => {
  it("va del más reciente al más antiguo: primero la reserva de Ana y después el préstamo devuelto de Luis", async () => {
    await devueltoPorLuisYReservadoPorAna();
    expect(await listarHistorial(almacen, "e1")).toEqual([
      { persona: ANA, devolucion: "2099-11-20", estado: "reservado" },
      { persona: LUIS, devolucion: "2099-11-01", estado: "devuelto" },
    ]);
  });

  it("una reserva entregada sale como prestada, en su sitio por la fecha de la solicitud", async () => {
    await solicitarEquipo(almacen, "e1", LUIS, "2099-11-01", ANTES);
    await entregarEquipo(almacen, "e1", DESPUES);
    expect(await listarHistorial(almacen, "e1")).toEqual([{ persona: LUIS, devolucion: "2099-11-01", estado: "prestado" }]);
  });

  it("solo enseña los préstamos de ese equipo", async () => {
    await devueltoPorLuisYReservadoPorAna();
    await prestarEquipo(almacen, "e2", LUIS, "2099-12-01", DESPUES);
    expect(await listarHistorial(almacen, "e2")).toEqual([{ persona: LUIS, devolucion: "2099-12-01", estado: "prestado" }]);
  });

  it("con la misma fecha de creación, la entrada activa va antes que la devuelta", async () => {
    await prestarEquipo(almacen, "e1", LUIS, "2099-11-01", DESPUES);
    await registrarDevolucion(almacen, "e1");
    await solicitarEquipo(almacen, "e1", ANA, "2099-11-20", DESPUES);
    expect((await listarHistorial(almacen, "e1")).map((e) => e.estado)).toEqual(["reservado", "devuelto"]);
  });

  it("un equipo sin préstamos tiene el historial vacío", async () => {
    expect(await listarHistorial(almacen, "e2")).toEqual([]);
  });

  it("un equipo que no existe responde 404 «No existe el equipo»", async () => {
    expect(await rechazo(listarHistorial(almacen, "no-existe"))).toEqual({ status: 404, mensaje: "No existe el equipo" });
  });
});

describe("GET /api/equipos/{id}/historial (HU-EQU-03)", () => {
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

  const historial = (app: FastifyInstance, id: string) => app.inject({ method: "GET", url: `/api/equipos/${id}/historial` });

  it("con el «Portátil 07» devuelto por luis.gomez@empresa.com y reservado por ana.perez@empresa.com, IT recibe 200 con la reserva y después el préstamo devuelto", async () => {
    await devueltoPorLuisYReservadoPorAna();
    const app = await servidor();
    const respuesta = await historial(app, "e1");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: ANA, devolucion: "2099-11-20", estado: "reservado" },
      { persona: LUIS, devolucion: "2099-11-01", estado: "devuelto" },
    ]);
    await app.close();
  });

  it("con un equipo que no existe, IT recibe 404 «No existe el equipo»", async () => {
    const app = await servidor();
    const respuesta = await historial(app, "no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
    await app.close();
  });

  it("quien no es de IT recibe 403 «Solo IT puede hacer esto.»", async () => {
    await devueltoPorLuisYReservadoPorAna();
    const app = await servidor(ANA);
    const respuesta = await historial(app, "e1");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    await app.close();
  });
});
