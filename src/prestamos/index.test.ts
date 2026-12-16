// Las rutas del contexto con un servidor Fastify mínimo: la persona sale de la cabecera, como si el servidor de la
// aplicación ya hubiera verificado su token de Google. Las de equipos van también, para dar de alta los equipos.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import type { Persona } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";
import { PRESTAMOS, SITUACIONES, hoyEnMadrid, type DocumentoPrestamo, type Situacion } from "./prestamos.js";

const MARTA = "marta.ruiz@empresa.com";
const LUIS = "luis.gomez@empresa.com";
const ANA = "ana.perez@empresa.com";

let app: FastifyInstance;
let almacen: Almacen;

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", MARTA);
  almacen = almacenEnMemoria();
  app = Fastify();
  app.decorateRequest("persona", null);
  app.addHook("onRequest", (request, _reply, hecho) => {
    const email = request.headers["x-correo"];
    request.persona = typeof email === "string" ? ({ email, nombre: email } satisfies Persona) : null;
    hecho();
  });
  await app.register(rutasDeEquipos, { almacen });
  await app.register(rutas, { almacen });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

async function alta(nombre: string): Promise<string> {
  const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { "x-correo": MARTA }, payload: { nombre } });
  expect(respuesta.statusCode).toBe(201);
  return respuesta.json<{ id: string }>().id;
}

function lista(correo?: string) {
  return app.inject({ method: "GET", url: "/api/equipos", headers: correo ? { "x-correo": correo } : {} });
}

describe("GET /api/equipos", () => {
  it("HU-EQU-02: el empleado ve «Portátil 07» con su id y el estado disponible, sin persona ni devolucion", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await lista(LUIS);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("HU-EQU-02: sin sesión iniciada recibe 401 «Inicia sesión con Google.» y no ve «Portátil 07»", async () => {
    await alta("Portátil 07");
    const respuesta = await lista();
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(respuesta.body).not.toContain("Portátil 07");
  });

  it("sin equipos da una lista vacía", async () => {
    const respuesta = await lista(LUIS);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("un equipo con préstamo activo lleva su estado, la persona y la devolución; uno devuelto, ninguno", async () => {
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 12");
    await almacen.guardar(SITUACIONES, portatil, {
      equipoId: portatil,
      ultimoNumero: 1,
      prestamoActivo: { numero: 1, persona: LUIS, devolucion: "2099-11-20", estado: "reservado" },
    } satisfies Situacion);
    await almacen.guardar(SITUACIONES, monitor, { equipoId: monitor, ultimoNumero: 1, prestamoActivo: null } satisfies Situacion);
    const respuesta = await lista(LUIS);
    expect(respuesta.json()).toEqual([
      { id: monitor, nombre: "Monitor 12", estado: "disponible" },
      { id: portatil, nombre: "Portátil 07", estado: "reservado", persona: LUIS, devolucion: "2099-11-20" },
    ]);
  });
});

function pedir(id: string, correo: string | undefined, payload?: string | object, cabeceras: Record<string, string> = {}) {
  return app.inject({
    method: "POST",
    url: `/api/equipos/${id}/solicitud`,
    headers: { ...(correo ? { "x-correo": correo } : {}), ...cabeceras },
    ...(payload !== undefined ? { payload } : {}),
  });
}

async function estadoDe(id: string) {
  const equipos = (await lista(LUIS)).json<{ id: string; estado: string; persona?: string; devolucion?: string }[]>();
  return equipos.find((e) => e.id === id);
}

describe("POST /api/equipos/{id}/solicitud", () => {
  it("HU-PRE-01 criterio 1: «luis.gomez@empresa.com» pide «Portátil 07» hasta el 2099-11-20 y queda reservado a su nombre", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await pedir(id, LUIS, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "reservado", persona: LUIS, devolucion: "2099-11-20" });
    expect(await estadoDe(id)).toEqual({ id, nombre: "Portátil 07", estado: "reservado", persona: LUIS, devolucion: "2099-11-20" });
    expect(await almacen.obtener<DocumentoPrestamo>(PRESTAMOS, `${id}_1`)).toEqual({
      equipoId: id,
      numero: 1,
      persona: LUIS,
      devolucion: "2099-11-20",
      estado: "reservado",
    });
  });

  it("HU-PRE-01 criterio 2: con la fecha de hoy en Madrid como devolución, «Monitor 12» queda reservado", async () => {
    const id = await alta("Monitor 12");
    const hoy = hoyEnMadrid(new Date());
    const respuesta = await pedir(id, LUIS, { devolucion: hoy });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toMatchObject({ estado: "reservado", devolucion: hoy });
  });

  it("HU-PRE-01 criterio 3: la lista enseña «Monitor 12» reservado por «ana.perez@empresa.com» hasta el 2099-11-20", async () => {
    const id = await alta("Monitor 12");
    expect((await pedir(id, ANA, { devolucion: "2099-11-20" })).statusCode).toBe(201);
    expect(await estadoDe(id)).toEqual({ id, nombre: "Monitor 12", estado: "reservado", persona: ANA, devolucion: "2099-11-20" });
  });

  it("HU-PRE-01 criterio 4: dos personas lo piden a la vez; una recibe 201 y la otra 409, y queda a nombre de la primera", async () => {
    const id = await alta("Portátil 07");
    const [deLuis, deAna] = await Promise.all([pedir(id, LUIS, { devolucion: "2099-11-20" }), pedir(id, ANA, { devolucion: "2099-11-20" })]);
    const codigos = [deLuis.statusCode, deAna.statusCode].sort((a, b) => a - b);
    expect(codigos).toEqual([201, 409]);
    const perdedora = deLuis.statusCode === 409 ? deLuis : deAna;
    expect(perdedora.json()).toEqual({ error: "El equipo no está disponible" });
    const ganadora = deLuis.statusCode === 201 ? LUIS : ANA;
    expect(await estadoDe(id)).toMatchObject({ estado: "reservado", persona: ganadora });
  });

  it("HU-PRE-01 criterio 5: «Proyector 03» reservado por «ana.perez@empresa.com» da 409 y sigue a su nombre", async () => {
    const id = await alta("Proyector 03");
    expect((await pedir(id, ANA, { devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await pedir(id, LUIS, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await estadoDe(id)).toMatchObject({ estado: "reservado", persona: ANA });
  });

  it("un equipo prestado tampoco se puede pedir: 409 «El equipo no está disponible»", async () => {
    const id = await alta("Portátil 07");
    await almacen.guardar(SITUACIONES, id, {
      equipoId: id,
      ultimoNumero: 1,
      prestamoActivo: { numero: 1, persona: ANA, devolucion: "2099-11-20", estado: "prestado" },
    } satisfies Situacion);
    const respuesta = await pedir(id, LUIS, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("un equipo devuelto se puede volver a pedir, con el siguiente número de préstamo", async () => {
    const id = await alta("Portátil 07");
    await almacen.guardar(SITUACIONES, id, { equipoId: id, ultimoNumero: 2, prestamoActivo: null } satisfies Situacion);
    expect((await pedir(id, LUIS, { devolucion: "2099-11-20" })).statusCode).toBe(201);
    expect(await almacen.obtener<Situacion>(SITUACIONES, id)).toEqual({
      equipoId: id,
      ultimoNumero: 3,
      prestamoActivo: { numero: 3, persona: LUIS, devolucion: "2099-11-20", estado: "reservado" },
    });
    expect(await almacen.obtener<DocumentoPrestamo>(PRESTAMOS, `${id}_3`)).toMatchObject({ numero: 3, estado: "reservado" });
  });

  it("HU-PRE-01 criterio 6: sin fecha de devolución da 400 «Falta la fecha de devolución» y sigue disponible", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await pedir(id, LUIS, {});
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
    expect(await estadoDe(id)).toEqual({ id, nombre: "Portátil 07", estado: "disponible" });
  });

  it("sin cuerpo, con uno vacío que dice ser JSON o con JSON mal formado, también «Falta la fecha de devolución»", async () => {
    const id = await alta("Portátil 07");
    for (const respuesta of [
      await pedir(id, LUIS),
      await pedir(id, LUIS, "", { "content-type": "application/json" }),
      await pedir(id, LUIS, "{no es json", { "content-type": "application/json" }),
    ]) {
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
    }
    expect(await estadoDe(id)).toMatchObject({ estado: "disponible" });
  });

  it("HU-PRE-01 criterio 7: con la devolución 2026-02-30 da 400 «La fecha de devolución no es válida» y sigue disponible", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await pedir(id, LUIS, { devolucion: "2026-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    expect(await estadoDe(id)).toMatchObject({ estado: "disponible" });
  });

  it("HU-PRE-01 criterio 8: con la devolución 2020-01-10 da 400 «La fecha de devolución ya ha pasado» y sigue disponible", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await pedir(id, LUIS, { devolucion: "2020-01-10" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
    expect(await estadoDe(id)).toMatchObject({ estado: "disponible" });
  });

  it("HU-PRE-01 criterio 9: el equipo «no-existe» da 404 «No existe el equipo»", async () => {
    const respuesta = await pedir("no-existe", LUIS, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("la persona es la de la sesión aunque el cuerpo diga otra", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await pedir(id, LUIS, { devolucion: "2099-11-20", persona: ANA });
    expect(respuesta.json()).toMatchObject({ persona: LUIS });
  });

  it("sin sesión iniciada da 401 «Inicia sesión con Google.» y el equipo sigue disponible", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await pedir(id, undefined, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(await estadoDe(id)).toMatchObject({ estado: "disponible" });
  });
});

function entregar(id: string, correo: string | undefined, payload?: string | object, cabeceras: Record<string, string> = {}) {
  return app.inject({
    method: "POST",
    url: `/api/equipos/${id}/entrega`,
    headers: { ...(correo ? { "x-correo": correo } : {}), ...cabeceras },
    ...(payload !== undefined ? { payload } : {}),
  });
}

describe("POST /api/equipos/{id}/entrega", () => {
  it("HU-PRE-02 criterio 1: «Portátil 07» reservado por «luis.gomez@empresa.com» hasta el 2099-11-20 pasa a prestado con los mismos datos", async () => {
    const id = await alta("Portátil 07");
    expect((await pedir(id, LUIS, { devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await entregar(id, MARTA);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "prestado", persona: LUIS, devolucion: "2099-11-20" });
    expect(await estadoDe(id)).toEqual({ id, nombre: "Portátil 07", estado: "prestado", persona: LUIS, devolucion: "2099-11-20" });
  });

  it("la entrega es el mismo préstamo de la solicitud, que pasa a prestado", async () => {
    const id = await alta("Portátil 07");
    await pedir(id, LUIS, { devolucion: "2099-11-20" });
    await entregar(id, MARTA);
    expect(await almacen.obtener<Situacion>(SITUACIONES, id)).toEqual({
      equipoId: id,
      ultimoNumero: 1,
      prestamoActivo: { numero: 1, persona: LUIS, devolucion: "2099-11-20", estado: "prestado" },
    });
    expect(await almacen.obtener<DocumentoPrestamo>(PRESTAMOS, `${id}_1`)).toEqual({
      equipoId: id,
      numero: 1,
      persona: LUIS,
      devolucion: "2099-11-20",
      estado: "prestado",
    });
    expect(await almacen.obtener(PRESTAMOS, `${id}_2`)).toBeUndefined();
  });

  it("HU-PRE-02 criterio 2: «Monitor 12» disponible da 409 «El equipo no está reservado» y sigue disponible", async () => {
    const id = await alta("Monitor 12");
    const respuesta = await entregar(id, MARTA);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    expect(await estadoDe(id)).toEqual({ id, nombre: "Monitor 12", estado: "disponible" });
  });

  it("un equipo ya prestado da 409 «El equipo no está reservado» y sigue prestado", async () => {
    const id = await alta("Portátil 07");
    await pedir(id, LUIS, { devolucion: "2099-11-20" });
    expect((await entregar(id, MARTA)).statusCode).toBe(200);
    const respuesta = await entregar(id, MARTA);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    expect(await estadoDe(id)).toMatchObject({ estado: "prestado", persona: LUIS });
  });

  it("dos entregas a la vez del mismo equipo: una recibe 200 y la otra 409", async () => {
    const id = await alta("Portátil 07");
    await pedir(id, LUIS, { devolucion: "2099-11-20" });
    const respuestas = await Promise.all([entregar(id, MARTA), entregar(id, MARTA)]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([200, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("HU-PRE-02 criterio 3: el equipo «no-existe» da 404 «No existe el equipo»", async () => {
    const respuesta = await entregar("no-existe", MARTA);
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("HU-PRE-02 criterio 4: el empleado «luis.gomez@empresa.com» recibe 403 «Solo IT puede hacer esto.» y sigue reservado", async () => {
    const id = await alta("Portátil 07");
    await pedir(id, LUIS, { devolucion: "2099-11-20" });
    const respuesta = await entregar(id, LUIS);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await estadoDe(id)).toMatchObject({ estado: "reservado", persona: LUIS });
  });

  it("el permiso va antes que el equipo: quien no es de IT recibe 403 también con un equipo que no existe", async () => {
    const respuesta = await entregar("no-existe", LUIS);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin sesión iniciada da 401 «Inicia sesión con Google.» y sigue reservado", async () => {
    const id = await alta("Portátil 07");
    await pedir(id, LUIS, { devolucion: "2099-11-20" });
    const respuesta = await entregar(id, undefined);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(await estadoDe(id)).toMatchObject({ estado: "reservado" });
  });

  it("no lee el cuerpo: entrega igual con uno vacío que dice ser JSON, con JSON mal formado o con cualquier otro", async () => {
    const cuerpos: [string | object, Record<string, string>][] = [
      ["", { "content-type": "application/json" }],
      ["{no es json", { "content-type": "application/json" }],
      [{ persona: ANA, devolucion: "2020-01-01" }, {}],
      ["texto", { "content-type": "text/plain" }],
    ];
    for (const [numero, [payload, cabeceras]] of cuerpos.entries()) {
      const id = await alta(`Portátil ${numero}`);
      await pedir(id, LUIS, { devolucion: "2099-11-20" });
      const respuesta = await entregar(id, MARTA, payload, cabeceras);
      expect(respuesta.statusCode).toBe(200);
      expect(respuesta.json()).toMatchObject({ estado: "prestado", persona: LUIS, devolucion: "2099-11-20" });
    }
  });

  it("con un cuerpo mal formado, quien no es de IT sigue recibiendo 403", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await entregar(id, LUIS, "{no es json", { "content-type": "application/json" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });
});
