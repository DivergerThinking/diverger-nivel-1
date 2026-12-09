import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";
import { devolverEquipo, entregarEquipo, listarHistorial, prestarEquipo, solicitarEquipo } from "./prestamos.js";

const ANA = { email: "ana.perez@empresa.com", nombre: "Ana" };
const TECNICO = { email: "tecnico@empresa.com", nombre: "Técnico" };
const LUIS = "luis.gomez@empresa.com";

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

function consultar(id: string, token?: string) {
  return app.inject({
    method: "GET",
    url: `/api/equipos/${id}/historial`,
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

describe("listarHistorial", () => {
  it("devuelve las líneas del más reciente al más antiguo, aunque se escriban casi a la vez", async () => {
    const portatil = await crearEquipo("Portátil 07");
    await prestarEquipo(almacen, portatil, LUIS, "2020-11-10");
    await devolverEquipo(almacen, portatil);
    await prestarEquipo(almacen, portatil, ANA.email, "2099-12-20");
    expect(await listarHistorial(almacen, portatil)).toEqual([
      { persona: ANA.email, devolucion: "2099-12-20", estado: "prestado" },
      { persona: LUIS, devolucion: "2020-11-10", estado: "devuelto" },
      { persona: LUIS, devolucion: "2020-11-10", estado: "prestado" },
    ]);
  });

  it("recoge el ciclo reservado, prestado y devuelto", async () => {
    const portatil = await crearEquipo("Portátil 07");
    await solicitarEquipo(almacen, portatil, ANA.email, "2099-12-20", "2020-01-01");
    await entregarEquipo(almacen, portatil);
    await devolverEquipo(almacen, portatil);
    expect((await listarHistorial(almacen, portatil)).map((l) => l.estado)).toEqual(["devuelto", "prestado", "reservado"]);
  });

  it("solo incluye las líneas del equipo pedido", async () => {
    const portatil = await crearEquipo("Portátil 07");
    const monitor = await crearEquipo("Monitor 03");
    await prestarEquipo(almacen, portatil, ANA.email, "2099-12-20");
    await prestarEquipo(almacen, monitor, LUIS, "2099-12-21");
    expect(await listarHistorial(almacen, monitor)).toEqual([{ persona: LUIS, devolucion: "2099-12-21", estado: "prestado" }]);
  });

  it("un equipo sin préstamos tiene el historial vacío", async () => {
    const portatil = await crearEquipo("Portátil 07");
    expect(await listarHistorial(almacen, portatil)).toEqual([]);
  });

  it("un equipo que no existe lanza 404 «No existe el equipo»", async () => {
    await expect(listarHistorial(almacen, "no-existe")).rejects.toMatchObject({ status: 404, message: "No existe el equipo" });
  });
});

describe("GET /api/equipos/{id}/historial", () => {
  it("IT recibe 200 con persona, devolución y estado, del más reciente al más antiguo", async () => {
    const portatil = await crearEquipo("Portátil 07");
    await prestarEquipo(almacen, portatil, LUIS, "2020-11-10");
    await devolverEquipo(almacen, portatil);
    await prestarEquipo(almacen, portatil, ANA.email, "2099-12-20");
    const respuesta = await consultar(portatil, "tecnico");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: ANA.email, devolucion: "2099-12-20", estado: "prestado" },
      { persona: LUIS, devolucion: "2020-11-10", estado: "devuelto" },
      { persona: LUIS, devolucion: "2020-11-10", estado: "prestado" },
    ]);
  });

  it("un equipo que no existe recibe 404 «No existe el equipo»", async () => {
    const respuesta = await consultar("no-existe", "tecnico");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("quien no está en CORREOS_IT recibe 403 «Solo IT puede hacer esto.»", async () => {
    const portatil = await crearEquipo("Portátil 07");
    const respuesta = await consultar(portatil, "ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin sesión recibe 401 «Inicia sesión con Google.»", async () => {
    const portatil = await crearEquipo("Portátil 07");
    const respuesta = await consultar(portatil);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});
