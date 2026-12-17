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

function prestar(id: string, correo: string | undefined, payload?: string | object, cabeceras: Record<string, string> = {}) {
  return app.inject({
    method: "POST",
    url: `/api/equipos/${id}/prestamo`,
    headers: { ...(correo ? { "x-correo": correo } : {}), ...cabeceras },
    ...(payload !== undefined ? { payload } : {}),
  });
}

describe("POST /api/equipos/{id}/prestamo", () => {
  const FALTAN = { error: "Faltan la persona o la fecha de devolución" };

  it("HU-PRE-03 criterio 1: presta «Portátil 07» a «ana.perez@empresa.com» hasta el 2099-11-20 y queda prestado a su nombre", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "prestado", persona: ANA, devolucion: "2099-11-20" });
    expect(await almacen.obtener<DocumentoPrestamo>(PRESTAMOS, `${id}_1`)).toEqual({
      equipoId: id,
      numero: 1,
      persona: ANA,
      devolucion: "2099-11-20",
      estado: "prestado",
    });
  });

  it("HU-PRE-03 criterio 2: con la devolución 2020-01-10, anterior a hoy, «Monitor 12» queda prestado", async () => {
    const id = await alta("Monitor 12");
    const respuesta = await prestar(id, MARTA, { persona: ANA, devolucion: "2020-01-10" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toMatchObject({ estado: "prestado", devolucion: "2020-01-10" });
  });

  it("HU-PRE-03 criterio 3: el empleado ve «Proyector 03» prestado a «ana.perez@empresa.com» hasta el 2099-12-01", async () => {
    const id = await alta("Proyector 03");
    expect((await prestar(id, MARTA, { persona: ANA, devolucion: "2099-12-01" })).statusCode).toBe(201);
    const respuesta = await lista(LUIS);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Proyector 03", estado: "prestado", persona: ANA, devolucion: "2099-12-01" }]);
  });

  it("HU-PRE-03 criterio 4: una solicitud y un préstamo a la vez; uno recibe 201 y el otro 409, y queda a nombre de una sola persona", async () => {
    const id = await alta("Proyector 03");
    const [solicitud, prestamo] = await Promise.all([
      pedir(id, LUIS, { devolucion: "2099-11-20" }),
      prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" }),
    ]);
    expect([solicitud.statusCode, prestamo.statusCode].sort((a, b) => a - b)).toEqual([201, 409]);
    const perdedora = solicitud.statusCode === 409 ? solicitud : prestamo;
    expect(perdedora.json()).toEqual({ error: "El equipo no está disponible" });
    const esperado = solicitud.statusCode === 201 ? { estado: "reservado", persona: LUIS } : { estado: "prestado", persona: ANA };
    expect(await estadoDe(id)).toMatchObject(esperado);
    expect(await almacen.obtener(PRESTAMOS, `${id}_2`)).toBeUndefined();
  });

  it("dos préstamos a la vez del mismo equipo: uno recibe 201 y el otro 409", async () => {
    const id = await alta("Portátil 07");
    const respuestas = await Promise.all([
      prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" }),
      prestar(id, MARTA, { persona: LUIS, devolucion: "2099-11-20" }),
    ]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("HU-PRE-03 criterio 5: «Portátil 07» reservado por «luis.gomez@empresa.com» da 409 y la reserva sigue a su nombre", async () => {
    const id = await alta("Portátil 07");
    expect((await pedir(id, LUIS, { devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await estadoDe(id)).toMatchObject({ estado: "reservado", persona: LUIS });
  });

  it("un equipo ya prestado tampoco se puede prestar: 409 «El equipo no está disponible»", async () => {
    const id = await alta("Portátil 07");
    expect((await prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await prestar(id, MARTA, { persona: LUIS, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await estadoDe(id)).toMatchObject({ estado: "prestado", persona: ANA });
  });

  it("un equipo devuelto se puede volver a prestar, con el siguiente número de préstamo", async () => {
    const id = await alta("Portátil 07");
    await almacen.guardar(SITUACIONES, id, { equipoId: id, ultimoNumero: 2, prestamoActivo: null } satisfies Situacion);
    expect((await prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" })).statusCode).toBe(201);
    expect(await almacen.obtener<Situacion>(SITUACIONES, id)).toEqual({
      equipoId: id,
      ultimoNumero: 3,
      prestamoActivo: { numero: 3, persona: ANA, devolucion: "2099-11-20", estado: "prestado" },
    });
  });

  it("HU-PRE-03 criterio 6: sin persona da 400 «Faltan la persona o la fecha de devolución» y sigue disponible", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await prestar(id, MARTA, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual(FALTAN);
    expect(await estadoDe(id)).toEqual({ id, nombre: "Portátil 07", estado: "disponible" });
  });

  it("HU-PRE-03 criterio 7: sin fecha de devolución da 400 «Faltan la persona o la fecha de devolución» y sigue disponible", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await prestar(id, MARTA, { persona: ANA });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual(FALTAN);
    expect(await estadoDe(id)).toEqual({ id, nombre: "Portátil 07", estado: "disponible" });
  });

  it("sin cuerpo, con uno vacío que dice ser JSON o con JSON mal formado, también «Faltan la persona o la fecha de devolución»", async () => {
    const id = await alta("Portátil 07");
    for (const respuesta of [
      await prestar(id, MARTA),
      await prestar(id, MARTA, "", { "content-type": "application/json" }),
      await prestar(id, MARTA, "{no es json", { "content-type": "application/json" }),
    ]) {
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual(FALTAN);
    }
    expect(await estadoDe(id)).toMatchObject({ estado: "disponible" });
  });

  it("HU-PRE-03 criterio 8: con la devolución 2026-02-30 da 400 «La fecha de devolución no es válida» y sigue disponible", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await prestar(id, MARTA, { persona: ANA, devolucion: "2026-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    expect(await estadoDe(id)).toMatchObject({ estado: "disponible" });
  });

  it("HU-PRE-03 criterio 9: el equipo «no-existe» da 404 «No existe el equipo»", async () => {
    const respuesta = await prestar("no-existe", MARTA, { persona: ANA, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("HU-PRE-03 criterio 10: el empleado «luis.gomez@empresa.com» recibe 403 «Solo IT puede hacer esto.» y sigue disponible", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await prestar(id, LUIS, { persona: ANA, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await estadoDe(id)).toEqual({ id, nombre: "Portátil 07", estado: "disponible" });
  });

  it("el permiso va antes que los datos y el equipo: quien no es de IT recibe 403 sin datos, con uno mal formado o con un equipo que no existe", async () => {
    const id = await alta("Portátil 07");
    for (const respuesta of [
      await prestar(id, LUIS, {}),
      await prestar(id, LUIS, "{no es json", { "content-type": "application/json" }),
      await prestar("no-existe", LUIS, { persona: ANA, devolucion: "2099-11-20" }),
    ]) {
      expect(respuesta.statusCode).toBe(403);
      expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    }
  });

  it("sin sesión iniciada da 401 «Inicia sesión con Google.» y sigue disponible", async () => {
    const id = await alta("Portátil 07");
    for (const respuesta of [
      await prestar(id, undefined, { persona: ANA, devolucion: "2099-11-20" }),
      await prestar(id, undefined, "{no es json", { "content-type": "application/json" }),
    ]) {
      expect(respuesta.statusCode).toBe(401);
      expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    }
    expect(await estadoDe(id)).toMatchObject({ estado: "disponible" });
  });
});

function devolver(id: string, correo: string | undefined, payload?: string | object, cabeceras: Record<string, string> = {}) {
  return app.inject({
    method: "POST",
    url: `/api/equipos/${id}/devolucion`,
    headers: { ...(correo ? { "x-correo": correo } : {}), ...cabeceras },
    ...(payload !== undefined ? { payload } : {}),
  });
}

describe("POST /api/equipos/{id}/devolucion", () => {
  const NO_PRESTADO = { error: "El equipo no está prestado" };

  it("HU-PRE-04 criterio 1: «Portátil 07» prestado a «ana.perez@empresa.com» hasta el 2099-11-20 vuelve a estar disponible, sin persona ni devolucion", async () => {
    const id = await alta("Portátil 07");
    expect((await prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await devolver(id, MARTA);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "disponible" });
    expect(await estadoDe(id)).toEqual({ id, nombre: "Portátil 07", estado: "disponible" });
  });

  it("el préstamo queda devuelto y el equipo, sin préstamo activo, se puede volver a pedir con el siguiente número", async () => {
    const id = await alta("Portátil 07");
    await prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" });
    await devolver(id, MARTA);
    expect(await almacen.obtener<Situacion>(SITUACIONES, id)).toEqual({ equipoId: id, ultimoNumero: 1, prestamoActivo: null });
    expect(await almacen.obtener<DocumentoPrestamo>(PRESTAMOS, `${id}_1`)).toEqual({
      equipoId: id,
      numero: 1,
      persona: ANA,
      devolucion: "2099-11-20",
      estado: "devuelto",
    });
    expect((await pedir(id, LUIS, { devolucion: "2099-12-01" })).statusCode).toBe(201);
    expect(await almacen.obtener<DocumentoPrestamo>(PRESTAMOS, `${id}_2`)).toMatchObject({ numero: 2, persona: LUIS, estado: "reservado" });
  });

  it("también se devuelve un equipo entregado tras una solicitud", async () => {
    const id = await alta("Monitor 12");
    await pedir(id, LUIS, { devolucion: "2099-11-20" });
    expect((await entregar(id, MARTA)).statusCode).toBe(200);
    const respuesta = await devolver(id, MARTA);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Monitor 12", estado: "disponible" });
  });

  it("HU-PRE-04 criterio 2: «Monitor 12» reservado por «luis.gomez@empresa.com» da 409 «El equipo no está prestado» y sigue reservado", async () => {
    const id = await alta("Monitor 12");
    expect((await pedir(id, LUIS, { devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await devolver(id, MARTA);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual(NO_PRESTADO);
    expect(await estadoDe(id)).toMatchObject({ estado: "reservado", persona: LUIS });
  });

  it("un equipo disponible da 409 «El equipo no está prestado» y sigue disponible", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await devolver(id, MARTA);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual(NO_PRESTADO);
    expect(await estadoDe(id)).toEqual({ id, nombre: "Portátil 07", estado: "disponible" });
  });

  it("dos devoluciones a la vez del mismo equipo: una recibe 200 y la otra 409", async () => {
    const id = await alta("Portátil 07");
    await prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" });
    const respuestas = await Promise.all([devolver(id, MARTA), devolver(id, MARTA)]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([200, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual(NO_PRESTADO);
  });

  it("HU-PRE-04 criterio 3: el equipo «no-existe» da 404 «No existe el equipo»", async () => {
    const respuesta = await devolver("no-existe", MARTA);
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("HU-PRE-04 criterio 4: la empleada «ana.perez@empresa.com» recibe 403 «Solo IT puede hacer esto.» y sigue prestado", async () => {
    const id = await alta("Portátil 07");
    await prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" });
    const respuesta = await devolver(id, ANA);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await estadoDe(id)).toMatchObject({ estado: "prestado", persona: ANA });
  });

  it("el permiso va antes que el equipo: quien no es de IT recibe 403 también con un equipo que no existe o un cuerpo mal formado", async () => {
    for (const respuesta of [
      await devolver("no-existe", ANA),
      await devolver("no-existe", ANA, "{no es json", { "content-type": "application/json" }),
    ]) {
      expect(respuesta.statusCode).toBe(403);
      expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    }
  });

  it("sin sesión iniciada da 401 «Inicia sesión con Google.» y sigue prestado", async () => {
    const id = await alta("Portátil 07");
    await prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" });
    const respuesta = await devolver(id, undefined);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(await estadoDe(id)).toMatchObject({ estado: "prestado" });
  });

  it("no lee el cuerpo: devuelve igual con uno vacío que dice ser JSON, con JSON mal formado o con cualquier otro", async () => {
    const cuerpos: [string | object, Record<string, string>][] = [
      ["", { "content-type": "application/json" }],
      ["{no es json", { "content-type": "application/json" }],
      [{ persona: LUIS }, {}],
      ["texto", { "content-type": "text/plain" }],
    ];
    for (const [numero, [payload, cabeceras]] of cuerpos.entries()) {
      const id = await alta(`Portátil ${numero}`);
      await prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" });
      const respuesta = await devolver(id, MARTA, payload, cabeceras);
      expect(respuesta.statusCode).toBe(200);
      expect(respuesta.json()).toEqual({ id, nombre: `Portátil ${numero}`, estado: "disponible" });
    }
  });
});

function historial(id: string, correo?: string) {
  return app.inject({ method: "GET", url: `/api/equipos/${id}/historial`, headers: correo ? { "x-correo": correo } : {} });
}

describe("GET /api/equipos/{id}/historial", () => {
  it("HU-SEG-02 criterio 1: «Portátil 07» da primero la reserva de «luis.gomez@empresa.com» y después el préstamo devuelto de «ana.perez@empresa.com»", async () => {
    const id = await alta("Portátil 07");
    expect((await prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" })).statusCode).toBe(201);
    expect((await devolver(id, MARTA)).statusCode).toBe(200);
    expect((await pedir(id, LUIS, { devolucion: "2099-12-01" })).statusCode).toBe(201);
    const respuesta = await historial(id, MARTA);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: LUIS, devolucion: "2099-12-01", estado: "reservado" },
      { persona: ANA, devolucion: "2099-11-20", estado: "devuelto" },
    ]);
  });

  it("HU-SEG-02 criterio 2: «Monitor 12», entregado a «luis.gomez@empresa.com» tras su solicitud, da un solo préstamo prestado", async () => {
    const id = await alta("Monitor 12");
    expect((await pedir(id, LUIS, { devolucion: "2099-11-20" })).statusCode).toBe(201);
    expect((await entregar(id, MARTA)).statusCode).toBe(200);
    const respuesta = await historial(id, MARTA);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ persona: LUIS, devolucion: "2099-11-20", estado: "prestado" }]);
  });

  it("HU-SEG-02 criterio 3: el equipo «no-existe» da 404 «No existe el equipo»", async () => {
    const respuesta = await historial("no-existe", MARTA);
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("HU-SEG-02 criterio 4: el empleado «luis.gomez@empresa.com» recibe 403 «Solo IT puede hacer esto.» y no ve ningún préstamo", async () => {
    const id = await alta("Portátil 07");
    await prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" });
    const respuesta = await historial(id, LUIS);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(respuesta.body).not.toContain(ANA);
  });

  it("un equipo sin préstamos da una lista vacía, y no se mezclan los préstamos de otros equipos", async () => {
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 12");
    await prestar(monitor, MARTA, { persona: ANA, devolucion: "2099-11-20" });
    const respuesta = await historial(portatil, MARTA);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("va del préstamo más reciente al más antiguo por su número, también con más de nueve", async () => {
    const id = await alta("Portátil 07");
    for (let numero = 1; numero <= 11; numero++) {
      expect((await prestar(id, MARTA, { persona: `persona${numero}@empresa.com`, devolucion: "2099-11-20" })).statusCode).toBe(201);
      if (numero < 11) expect((await devolver(id, MARTA)).statusCode).toBe(200);
    }
    const personas = (await historial(id, MARTA)).json<{ persona: string }[]>().map((p) => p.persona);
    expect(personas).toEqual(Array.from({ length: 11 }, (_, i) => `persona${11 - i}@empresa.com`));
  });

  it("el permiso va antes que el equipo: quien no es de IT recibe 403 también con un equipo que no existe", async () => {
    const respuesta = await historial("no-existe", LUIS);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin sesión iniciada da 401 «Inicia sesión con Google.» y ningún préstamo", async () => {
    const id = await alta("Portátil 07");
    await prestar(id, MARTA, { persona: ANA, devolucion: "2099-11-20" });
    const respuesta = await historial(id);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(respuesta.body).not.toContain(ANA);
  });
});

function vencidos(correo?: string) {
  return app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: correo ? { "x-correo": correo } : {} });
}

describe("GET /api/prestamos/vencidos", () => {
  it("HU-SEG-01 criterio 1: ve «Monitor 12» (2020-01-10) antes que «Portátil 07» (2020-03-15), con id, nombre, persona y devolucion", async () => {
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 12");
    expect((await prestar(portatil, MARTA, { persona: ANA, devolucion: "2020-03-15" })).statusCode).toBe(201);
    expect((await prestar(monitor, MARTA, { persona: LUIS, devolucion: "2020-01-10" })).statusCode).toBe(201);
    const respuesta = await vencidos(MARTA);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: monitor, nombre: "Monitor 12", persona: LUIS, devolucion: "2020-01-10" },
      { id: portatil, nombre: "Portátil 07", persona: ANA, devolucion: "2020-03-15" },
    ]);
  });

  it("HU-SEG-01 criterio 2: «Proyector 03» prestado con la fecha de hoy en Madrid como devolución no aparece", async () => {
    const id = await alta("Proyector 03");
    expect((await prestar(id, MARTA, { persona: ANA, devolucion: hoyEnMadrid(new Date()) })).statusCode).toBe(201);
    const respuesta = await vencidos(MARTA);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
    expect(respuesta.body).not.toContain("Proyector 03");
  });

  it("HU-SEG-01 criterio 3: el empleado «luis.gomez@empresa.com» recibe 403 «Solo IT puede hacer esto.» y no ve ningún préstamo", async () => {
    const id = await alta("Monitor 12");
    await prestar(id, MARTA, { persona: ANA, devolucion: "2020-01-10" });
    const respuesta = await vencidos(LUIS);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(respuesta.body).not.toContain("Monitor 12");
  });

  it("ni los que vencen en el futuro, ni los reservados, ni los devueltos están vencidos", async () => {
    const futuro = await alta("Portátil 07");
    const devuelto = await alta("Monitor 12");
    const reservado = await alta("Proyector 03");
    await prestar(futuro, MARTA, { persona: ANA, devolucion: "2099-11-20" });
    await prestar(devuelto, MARTA, { persona: ANA, devolucion: "2020-01-10" });
    expect((await devolver(devuelto, MARTA)).statusCode).toBe(200);
    await almacen.guardar(SITUACIONES, reservado, {
      equipoId: reservado,
      ultimoNumero: 1,
      prestamoActivo: { numero: 1, persona: LUIS, devolucion: "2020-01-10", estado: "reservado" },
    } satisfies Situacion);
    const respuesta = await vencidos(MARTA);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("sin sesión iniciada da 401 «Inicia sesión con Google.» y ningún préstamo", async () => {
    const id = await alta("Monitor 12");
    await prestar(id, MARTA, { persona: ANA, devolucion: "2020-01-10" });
    const respuesta = await vencidos();
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(respuesta.body).not.toContain("Monitor 12");
  });
});
