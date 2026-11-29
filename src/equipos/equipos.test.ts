import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { crearServidor } from "../../app/server.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { esCuentaDeIt, listarEquipos, obtenerEquipo, rutas } from "./index.js";

const PERSONAS: Record<string, { email: string; nombre: string }> = {
  "token-it": { email: "it@empresa.com", nombre: "IT" },
  "token-lucia": { email: "lucia.gomez@empresa.com", nombre: "Lucía" },
};

let correosAnteriores: string | undefined;

beforeEach(() => {
  correosAnteriores = process.env["CORREOS_IT"];
  process.env["CORREOS_IT"] = "it@empresa.com,soporte@empresa.com";
});

afterEach(() => {
  if (correosAnteriores === undefined) delete process.env["CORREOS_IT"];
  else process.env["CORREOS_IT"] = correosAnteriores;
});

async function servidor(almacen: Almacen) {
  return crearServidor({
    googleClientId: "cliente",
    verificarToken: (token) => Promise.resolve(PERSONAS[token] ?? null),
    almacen,
    contextos: [rutas],
  });
}

function alta(app: Awaited<ReturnType<typeof servidor>>, token: string, payload: unknown) {
  return app.inject({
    method: "POST",
    url: "/api/equipos",
    headers: { authorization: `Bearer ${token}` },
    payload: payload as object,
  });
}

describe("POST /api/equipos", () => {
  it("da de alta un equipo disponible y lo lista", async () => {
    const almacen = almacenEnMemoria();
    const app = await servidor(almacen);
    const respuesta = await alta(app, "token-it", { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(201);
    const cuerpo = respuesta.json<{ id: string; nombre: string; estado: string }>();
    expect(cuerpo).toEqual({ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" });
    expect(await listarEquipos(almacen)).toEqual([{ id: cuerpo.id, nombre: "Portátil 07" }]);
    expect(await obtenerEquipo(almacen, cuerpo.id)).toEqual({ id: cuerpo.id, nombre: "Portátil 07" });
  });

  it.each([{ nombre: "" }, { nombre: "   " }, {}, { nombre: 7 }])("rechaza el nombre %j con 400", async (cuerpo) => {
    const almacen = almacenEnMemoria();
    const app = await servidor(almacen);
    const respuesta = await alta(app, "token-it", cuerpo);
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("rechaza un cuerpo ausente con 400", async () => {
    const app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { authorization: "Bearer token-it" } });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
  });

  it("rechaza con 409 un nombre que solo cambia en mayúsculas o espacios", async () => {
    const almacen = almacenEnMemoria();
    const app = await servidor(almacen);
    await alta(app, "token-it", { nombre: "Portátil 07" });
    const respuesta = await alta(app, "token-it", { nombre: " portátil 07 " });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("admite nombres con «/» y los distingue", async () => {
    const almacen = almacenEnMemoria();
    const app = await servidor(almacen);
    expect((await alta(app, "token-it", { nombre: "Cable A/B" })).statusCode).toBe(201);
    expect((await alta(app, "token-it", { nombre: "Cable A-B" })).statusCode).toBe(201);
    expect((await alta(app, "token-it", { nombre: "cable a/b" })).statusCode).toBe(409);
  });

  it("con dos altas a la vez del mismo nombre, una sale bien y la otra recibe 409", async () => {
    const almacen = almacenEnMemoria();
    const app = await servidor(almacen);
    const respuestas = await Promise.all([
      alta(app, "token-it", { nombre: "Monitor 03" }),
      alta(app, "token-it", { nombre: "MONITOR 03 " }),
    ]);
    expect(respuestas.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("responde 403 a una cuenta que no es de IT y no crea el equipo", async () => {
    const almacen = almacenEnMemoria();
    const app = await servidor(almacen);
    const respuesta = await alta(app, "token-lucia", { nombre: "Portátil 08" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("responde 401 sin token", async () => {
    const app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre: "X" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("esCuentaDeIt", () => {
  it("reconoce los correos de CORREOS_IT sin distinguir mayúsculas", () => {
    expect(esCuentaDeIt("IT@Empresa.com")).toBe(true);
    expect(esCuentaDeIt("soporte@empresa.com")).toBe(true);
    expect(esCuentaDeIt("lucia.gomez@empresa.com")).toBe(false);
  });

  it("no reconoce a nadie con la lista vacía o sin definir", () => {
    expect(esCuentaDeIt("", "")).toBe(false);
    delete process.env["CORREOS_IT"];
    expect(esCuentaDeIt("it@empresa.com")).toBe(false);
    expect(esCuentaDeIt("it@empresa.com", " , ")).toBe(false);
  });
});

describe("listarEquipos y obtenerEquipo", () => {
  it("no encuentran nada en un almacén vacío", async () => {
    const almacen = almacenEnMemoria();
    expect(await listarEquipos(almacen)).toEqual([]);
    expect(await obtenerEquipo(almacen, "no-existe")).toBeUndefined();
  });
});
