import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";
import { listarVencidos, prestarEquipo, solicitarEquipo } from "./prestamos.js";

const ANA = { email: "ana.perez@empresa.com", nombre: "Ana" };
const TECNICO = { email: "tecnico@empresa.com", nombre: "Técnico" };
const HOY = "2026-12-09";

let app: FastifyInstance;
let almacen: Almacen;
let correosIT: string | undefined;

async function crearEquipo(nombre: string): Promise<string> {
  const respuesta = await app.inject({
    method: "POST",
    url: "/api/equipos",
    headers: { authorization: "Bearer tecnico" },
    payload: { nombre },
  });
  return respuesta.json<{ id: string }>().id;
}

function consultar(token?: string) {
  return app.inject({
    method: "GET",
    url: "/api/prestamos/vencidos",
    ...(token ? { headers: { authorization: `Bearer ${token}` } } : {}),
  });
}

beforeEach(async () => {
  correosIT = process.env["CORREOS_IT"];
  process.env["CORREOS_IT"] = TECNICO.email;
  almacen = almacenEnMemoria();
  app = Fastify();
  app.decorateRequest("persona", null);
  app.addHook("onRequest", (request, _reply, hecho) => {
    const personas: Record<string, typeof ANA> = { "Bearer ana": ANA, "Bearer tecnico": TECNICO };
    request.persona = personas[request.headers.authorization ?? ""] ?? null;
    hecho();
  });
  await app.register(rutasDeEquipos, { almacen });
  await app.register(rutas, { almacen });
});

afterEach(async () => {
  if (correosIT === undefined) delete process.env["CORREOS_IT"];
  else process.env["CORREOS_IT"] = correosIT;
  await app.close();
});

describe("listarVencidos", () => {
  it("lista los prestados con devolución anterior a hoy, del más antiguo al más reciente, y deja fuera los demás", async () => {
    const portatil = await crearEquipo("Portátil 07");
    const monitor = await crearEquipo("Monitor 03");
    const proyector = await crearEquipo("Proyector 02");
    await prestarEquipo(almacen, portatil, ANA.email, "2026-12-05");
    await prestarEquipo(almacen, monitor, "luis.gomez@empresa.com", "2026-11-30");
    await prestarEquipo(almacen, proyector, ANA.email, "2026-12-20");
    expect(await listarVencidos(almacen, HOY)).toEqual([
      { id: monitor, nombre: "Monitor 03", persona: "luis.gomez@empresa.com", devolucion: "2026-11-30" },
      { id: portatil, nombre: "Portátil 07", persona: ANA.email, devolucion: "2026-12-05" },
    ]);
  });

  it("no incluye un equipo reservado aunque su fecha sea anterior a hoy", async () => {
    const portatil = await crearEquipo("Portátil 07");
    await solicitarEquipo(almacen, portatil, ANA.email, "2026-12-05", "2026-12-01");
    expect(await listarVencidos(almacen, HOY)).toEqual([]);
  });

  it("no incluye un préstamo que vence hoy", async () => {
    const portatil = await crearEquipo("Portátil 07");
    await prestarEquipo(almacen, portatil, ANA.email, HOY);
    expect(await listarVencidos(almacen, HOY)).toEqual([]);
  });

  it("sin préstamos devuelve una lista vacía", async () => {
    await crearEquipo("Portátil 07");
    expect(await listarVencidos(almacen, HOY)).toEqual([]);
  });
});

describe("GET /api/prestamos/vencidos", () => {
  it("IT recibe 200 con los vencidos, ordenados y con id, nombre, persona y devolución", async () => {
    const reciente = await crearEquipo("Portátil 07");
    const antiguo = await crearEquipo("Monitor 03");
    const futuro = await crearEquipo("Proyector 02");
    await prestarEquipo(almacen, reciente, ANA.email, "2020-12-05");
    await prestarEquipo(almacen, antiguo, ANA.email, "2020-11-30");
    await prestarEquipo(almacen, futuro, ANA.email, "2099-12-20");
    const respuesta = await consultar("tecnico");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: antiguo, nombre: "Monitor 03", persona: ANA.email, devolucion: "2020-11-30" },
      { id: reciente, nombre: "Portátil 07", persona: ANA.email, devolucion: "2020-12-05" },
    ]);
  });

  it("un equipo reservado con la devolución lejana no aparece", async () => {
    const portatil = await crearEquipo("Portátil 07");
    await solicitarEquipo(almacen, portatil, ANA.email, "2099-12-05", HOY);
    const respuesta = await consultar("tecnico");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("quien no está en CORREOS_IT recibe 403 «Solo IT puede hacer esto.»", async () => {
    const respuesta = await consultar("ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin sesión recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await consultar();
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});
