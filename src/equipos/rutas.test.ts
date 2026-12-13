import { afterEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { crearServidor } from "../../app/server.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { listarEquipos, rutas } from "./index.js";

// Cada token de prueba es el correo de quien lo trae.
const verificarToken = (token: string) => Promise.resolve(token.includes("@") ? { email: token, nombre: token } : null);

let app: FastifyInstance;
let almacen: Almacen;

async function servidor(correosIt: string): Promise<void> {
  vi.stubEnv("CORREOS_IT", correosIt);
  almacen = almacenEnMemoria();
  app = await crearServidor({ googleClientId: "cliente", verificarToken, almacen, contextos: [rutas] });
}

function alta(correo: string | null, cuerpo: unknown = { nombre: "Portátil 07" }) {
  return app.inject({
    method: "POST",
    url: "/api/equipos",
    headers: correo ? { authorization: `Bearer ${correo}` } : {},
    payload: cuerpo as Record<string, unknown>,
  });
}

afterEach(async () => {
  await app.close();
  vi.unstubAllEnvs();
});

describe("POST /api/equipos solo para IT (HU-ACC-02)", () => {
  it("una cuenta de CORREOS_IT da de alta aunque cambien las mayúsculas del correo", async () => {
    await servidor("it@empresa.com,inventario@empresa.com");
    const respuesta = await alta("IT@Empresa.com");
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" });
  });

  it("la cuenta de servicio del inventario, en CORREOS_IT, también da de alta", async () => {
    await servidor("it@empresa.com,inventario@empresa.com");
    expect((await alta("inventario@empresa.com")).statusCode).toBe(201);
  });

  it("una cuenta que no es de IT recibe 403 y no se crea ningún equipo", async () => {
    await servidor("it@empresa.com");
    const respuesta = await alta("ana.perez@empresa.com");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("a quien no es de IT le responde 403 antes de mirar el cuerpo", async () => {
    await servidor("it@empresa.com");
    const respuesta = await alta("ana.perez@empresa.com", { nombre: "" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin CORREOS_IT nadie es de IT", async () => {
    await servidor("");
    expect((await alta("it@empresa.com")).statusCode).toBe(403);
  });

  it("sin token responde 401", async () => {
    await servidor("it@empresa.com");
    const respuesta = await alta(null);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("POST /api/equipos (HU-INV-01)", () => {
  it("con un nombre repetido responde 409", async () => {
    await servidor("it@empresa.com");
    await alta("it@empresa.com");
    const respuesta = await alta("it@empresa.com", { nombre: " portátil 07 " });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
  });

  it("sin nombre responde 400", async () => {
    await servidor("it@empresa.com");
    for (const cuerpo of [{ nombre: "" }, {}]) {
      const respuesta = await alta("it@empresa.com", cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    }
  });
});
