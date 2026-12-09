import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearServidor } from "../../app/server.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import type { Persona } from "../../lib/auth.js";
import { rutas } from "./index.js";

const IT: Persona = { email: "it@empresa.com", nombre: "IT" };
const EMPLEADA: Persona = { email: "ana.perez@empresa.com", nombre: "Ana" };
const PERSONAS = new Map<string, Persona>([
  ["token-de-it", IT],
  ["token-de-ana", EMPLEADA],
]);

async function servidor(almacen: Almacen = almacenEnMemoria()) {
  return crearServidor({
    googleClientId: "cliente-de-prueba",
    verificarToken: (token) => Promise.resolve(PERSONAS.get(token) ?? null),
    almacen,
    contextos: [rutas],
    logger: false,
  });
}

function altaCon(token: string | null, nombre: unknown) {
  return {
    method: "POST" as const,
    url: "/api/equipos",
    headers: token ? { authorization: `Bearer ${token}` } : {},
    payload: { nombre },
  };
}

/** El cuerpo de la respuesta, sin dar por bueno su formato. */
function cuerpoDe(respuesta: { body: string }): unknown {
  return JSON.parse(respuesta.body);
}

beforeEach(() => {
  vi.stubEnv("CORREOS_IT", "it@empresa.com");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/equipos", () => {
  it("da de alta el equipo a IT y responde 201 con el equipo disponible", async () => {
    const app = await servidor();
    const respuesta = await app.inject(altaCon("token-de-it", "Portátil 07"));
    expect(respuesta.statusCode).toBe(201);
    const cuerpo = cuerpoDe(respuesta);
    expect(cuerpo).toMatchObject({ nombre: "Portátil 07", estado: "disponible" });
    expect(cuerpo).toHaveProperty("id");
  });

  it("responde 409 con el mensaje de la API si el nombre ya existe, sin distinguir mayúsculas ni espacios", async () => {
    const app = await servidor();
    await app.inject(altaCon("token-de-it", "Portátil 07"));
    const respuesta = await app.inject(altaCon("token-de-it", " portátil 07 "));
    expect(respuesta.statusCode).toBe(409);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Ya hay un equipo con ese nombre" });
  });

  it("responde 400 con «Falta el nombre del equipo» si el nombre está vacío o no viene", async () => {
    const app = await servidor();
    const vacio = await app.inject(altaCon("token-de-it", "  "));
    const ausente = await app.inject({ method: "POST", url: "/api/equipos", headers: { authorization: "Bearer token-de-it" } });
    for (const respuesta of [vacio, ausente]) {
      expect(respuesta.statusCode).toBe(400);
      expect(cuerpoDe(respuesta)).toEqual({ error: "Falta el nombre del equipo" });
    }
  });

  it("responde 403 con «Solo IT puede hacer esto.» a una cuenta que no está en CORREOS_IT", async () => {
    const app = await servidor();
    const respuesta = await app.inject(altaCon("token-de-ana", "Portátil 08"));
    expect(respuesta.statusCode).toBe(403);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("responde 401 con «Inicia sesión con Google.» sin token", async () => {
    const app = await servidor();
    const respuesta = await app.inject(altaCon(null, "Portátil 07"));
    expect(respuesta.statusCode).toBe(401);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Inicia sesión con Google." });
  });
});
