import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { tokenDeCabecera } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas } from "./index.js";

const PERSONAS: Record<string, string> = {
  "token-inventario": "inventario@empresa.com",
  "token-it": "IT@Empresa.com",
  "token-ana": "ana.perez@empresa.com",
};
const verificarToken = (token: string) => {
  const email = PERSONAS[token];
  return Promise.resolve(email ? { email, nombre: email } : null);
};

let app: FastifyInstance;
let almacen: Almacen;

async function servidor(correosIT: string): Promise<void> {
  vi.stubEnv("CORREOS_IT", correosIT);
  almacen = almacenEnMemoria();
  app = Fastify();
  app.decorateRequest("persona", null);
  // Lo que hace el servidor antes de las rutas: sin persona válida, 401.
  app.addHook("onRequest", async (request, reply) => {
    const token = tokenDeCabecera(request.headers.authorization);
    const persona = token ? await verificarToken(token) : null;
    if (!persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    request.persona = persona;
  });
  await app.register(rutas, { almacen });
}

const alta = (token: string | null, payload: unknown) =>
  app.inject({
    method: "POST",
    url: "/api/equipos",
    payload: payload as object,
    ...(token ? { headers: { authorization: `Bearer ${token}` } } : {}),
  });

afterEach(async () => {
  await app.close();
  vi.unstubAllEnvs();
});

describe("POST /api/equipos", () => {
  it("una cuenta de servicio de la lista da de alta un equipo disponible", async () => {
    await servidor("it@empresa.com,inventario@empresa.com");
    const respuesta = await alta("token-inventario", { nombre: "Portátil 08" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id: expect.any(String) as string, nombre: "Portátil 08", estado: "disponible" });
  });

  it("una cuenta de IT con otras mayúsculas también puede", async () => {
    await servidor("it@empresa.com");
    expect((await alta("token-it", { nombre: "Monitor 03" })).statusCode).toBe(201);
  });

  it("otra cuenta recibe 403 y no se crea el equipo", async () => {
    await servidor("it@empresa.com");
    const respuesta = await alta("token-ana", { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.listar("equipos")).toEqual([]);
    expect(await almacen.listar("nombresDeEquipo")).toEqual([]);
  });

  it("sin CORREOS_IT nadie es de IT", async () => {
    await servidor("");
    expect((await alta("token-it", { nombre: "Portátil 07" })).statusCode).toBe(403);
  });

  it("el 403 llega antes que la validación del nombre", async () => {
    await servidor("it@empresa.com");
    const respuesta = await alta("token-ana", { nombre: "" });
    expect(respuesta.statusCode).toBe(403);
  });

  it("sin token responde 401", async () => {
    await servidor("it@empresa.com");
    const respuesta = await alta(null, { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("un nombre vacío o ausente responde 400", async () => {
    await servidor("it@empresa.com");
    for (const cuerpo of [{ nombre: "" }, { nombre: "   " }, {}, { nombre: 7 }]) {
      const respuesta = await alta("token-it", cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    }
  });

  it("un nombre repetido, aunque cambien mayúsculas o espacios, responde 409", async () => {
    await servidor("it@empresa.com");
    expect((await alta("token-it", { nombre: "Portátil 07" })).statusCode).toBe(201);
    const respuesta = await alta("token-it", { nombre: " portátil 07 " });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
    expect(await almacen.listar("equipos")).toHaveLength(1);
  });

  it("dos altas simultáneas con el mismo nombre: una sale bien y la otra recibe 409", async () => {
    await servidor("it@empresa.com");
    const respuestas = await Promise.all([alta("token-it", { nombre: "Proyector 02" }), alta("token-it", { nombre: "Proyector 02" })]);
    expect(respuestas.map((r) => r.statusCode).sort()).toEqual([201, 409]);
  });
});
