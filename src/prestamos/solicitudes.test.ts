import { beforeEach, describe, expect, it } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { PRESTAMOS_ACTIVOS } from "./equipos.js";
import { rutas } from "./index.js";
import { ErrorDePrestamos, HISTORIAL, solicitarEquipo, type EntradaDeHistorial } from "./solicitudes.js";

const ANA = "ana.perez@empresa.com";
const LUIS = "luis.gomez@empresa.com";
// Un reloj fijo: hoy es 2026-12-14 en Madrid.
const AHORA = new Date("2026-12-14T10:00:00Z");

let almacen: Almacen;
beforeEach(async () => {
  almacen = almacenEnMemoria();
  // El equipo del inventario se guarda como lo guarda el contexto de equipos.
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

describe("solicitarEquipo (HU-PRE-01)", () => {
  it("reserva el equipo disponible a nombre de quien lo pide y apunta la reserva en el historial", async () => {
    expect(await solicitarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA)).toEqual({
      id: "e1",
      nombre: "Portátil 07",
      estado: "reservado",
      persona: ANA,
      devolucion: "2099-11-20",
    });
    expect(await almacen.obtener(PRESTAMOS_ACTIVOS, "e1")).toEqual({
      equipoId: "e1",
      estado: "reservado",
      persona: ANA,
      devolucion: "2099-11-20",
      historialId: expect.any(String) as string,
    });
    expect(await almacen.listar<EntradaDeHistorial>(HISTORIAL)).toEqual([
      { equipoId: "e1", persona: ANA, devolucion: "2099-11-20", estado: "reservado", creadoEn: AHORA.toISOString() },
    ]);
  });

  it("admite como devolución el mismo día de hoy en Madrid", async () => {
    expect((await solicitarEquipo(almacen, "e1", ANA, "2026-12-14", AHORA)).estado).toBe("reservado");
  });

  it("una fecha que no existe responde 400 «La fecha de devolución no es válida»", async () => {
    expect(await rechazo(solicitarEquipo(almacen, "e1", ANA, "2026-02-30", AHORA))).toEqual({ status: 400, mensaje: "La fecha de devolución no es válida" });
    expect(await rechazo(solicitarEquipo(almacen, "e1", ANA, 20991120, AHORA))).toEqual({ status: 400, mensaje: "La fecha de devolución no es válida" });
  });

  it("si hoy es 2026-12-14 en Madrid, el 2026-12-13 responde 400 «La fecha de devolución ya ha pasado»", async () => {
    expect(await rechazo(solicitarEquipo(almacen, "e1", ANA, "2026-12-13", AHORA))).toEqual({ status: 400, mensaje: "La fecha de devolución ya ha pasado" });
    expect(await almacen.obtener(PRESTAMOS_ACTIVOS, "e1")).toBeUndefined();
  });

  it("sin fecha responde 400 «Falta la fecha de devolución»", async () => {
    expect(await rechazo(solicitarEquipo(almacen, "e1", ANA, undefined, AHORA))).toEqual({ status: 400, mensaje: "Falta la fecha de devolución" });
    expect(await rechazo(solicitarEquipo(almacen, "e1", ANA, "", AHORA))).toEqual({ status: 400, mensaje: "Falta la fecha de devolución" });
  });

  it("un equipo reservado por otra persona responde 409 «El equipo no está disponible» y sigue a su nombre", async () => {
    await solicitarEquipo(almacen, "e1", LUIS, "2099-11-20", AHORA);
    expect(await rechazo(solicitarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA))).toEqual({ status: 409, mensaje: "El equipo no está disponible" });
    expect(await almacen.obtener(PRESTAMOS_ACTIVOS, "e1")).toMatchObject({ persona: LUIS });
    expect(await almacen.listar(HISTORIAL)).toHaveLength(1);
  });

  it("un equipo prestado responde 409 «El equipo no está disponible»", async () => {
    await almacen.guardar(PRESTAMOS_ACTIVOS, "e1", { equipoId: "e1", estado: "prestado", persona: LUIS, devolucion: "2099-11-20" });
    expect(await rechazo(solicitarEquipo(almacen, "e1", ANA, "2099-11-20", AHORA))).toEqual({ status: 409, mensaje: "El equipo no está disponible" });
  });

  it("un equipo que no existe responde 404 «No existe el equipo»", async () => {
    expect(await rechazo(solicitarEquipo(almacen, "no-existe", ANA, "2099-11-20", AHORA))).toEqual({ status: 404, mensaje: "No existe el equipo" });
  });
});

describe("POST /api/equipos/{id}/solicitud (HU-PRE-01)", () => {
  async function servidor(email: string | null = ANA): Promise<FastifyInstance> {
    const app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      request.persona = email ? { email, nombre: email } : null;
      hecho();
    });
    await app.register(rutas, { almacen });
    return app;
  }

  const pedir = (app: FastifyInstance, id: string, payload?: object) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, ...(payload ? { payload } : {}) });

  it("con el «Portátil 07» disponible, la empleada recibe 201 con el equipo reservado a su nombre", async () => {
    const app = await servidor();
    const respuesta = await pedir(app, "e1", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id: "e1", nombre: "Portátil 07", estado: "reservado", persona: ANA, devolucion: "2099-11-20" });
    const lista = await app.inject({ method: "GET", url: "/api/equipos" });
    expect(lista.json()).toEqual([{ id: "e1", nombre: "Portátil 07", estado: "reservado", persona: ANA, devolucion: "2099-11-20" }]);
    await app.close();
  });

  it("con {\"devolucion\": \"2026-02-30\"} recibe 400 «La fecha de devolución no es válida»", async () => {
    const app = await servidor();
    const respuesta = await pedir(app, "e1", { devolucion: "2026-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    await app.close();
  });

  it("con una fecha pasada recibe 400 «La fecha de devolución ya ha pasado»", async () => {
    const app = await servidor();
    const respuesta = await pedir(app, "e1", { devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
    await app.close();
  });

  it("dos solicitudes a la vez: una recibe 201 y la otra 409 «El equipo no está disponible»", async () => {
    const ana = await servidor(ANA);
    const luis = await servidor(LUIS);
    const respuestas = await Promise.all([pedir(ana, "e1", { devolucion: "2099-11-20" }), pedir(luis, "e1", { devolucion: "2099-11-21" })]);
    expect(respuestas.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    const rechazada = respuestas.find((r) => r.statusCode === 409);
    expect(rechazada?.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.listar(PRESTAMOS_ACTIVOS)).toHaveLength(1);
    expect(await almacen.listar(HISTORIAL)).toHaveLength(1);
    await Promise.all([ana.close(), luis.close()]);
  });

  it("con el equipo reservado por luis.gomez@empresa.com, ana.perez@empresa.com recibe 409", async () => {
    const luis = await servidor(LUIS);
    expect((await pedir(luis, "e1", { devolucion: "2099-11-20" })).statusCode).toBe(201);
    const ana = await servidor(ANA);
    const respuesta = await pedir(ana, "e1", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    await Promise.all([ana.close(), luis.close()]);
  });

  it("con el cuerpo {} recibe 400 «Falta la fecha de devolución»", async () => {
    const app = await servidor();
    const respuesta = await pedir(app, "e1", {});
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
    await app.close();
  });

  it("sin cuerpo recibe 400 «Falta la fecha de devolución»", async () => {
    const app = await servidor();
    const respuesta = await pedir(app, "e1");
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
    await app.close();
  });

  it("con un id de equipo que no existe recibe 404 «No existe el equipo»", async () => {
    const app = await servidor();
    const respuesta = await pedir(app, "no-existe", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
    await app.close();
  });

  it("sin persona en la sesión recibe 401", async () => {
    const app = await servidor(null);
    const respuesta = await pedir(app, "e1", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    await app.close();
  });
});
