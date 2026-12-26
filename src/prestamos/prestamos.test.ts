import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { diaEnMadrid, esCuentaDeIt, ESTADOS, listarVencidos, type DocumentoEstadoEquipo } from "./prestamos.js";
import { crearRutas, listarEquiposConEstado, rutas } from "./index.js";

const PERSONAS: Record<string, { email: string; nombre: string }> = {
  "token-it": { email: "it@empresa.com", nombre: "IT" },
  "token-it-mayusculas": { email: "IT@empresa.com", nombre: "IT" },
  "token-luis": { email: "luis.gomez@empresa.com", nombre: "Luis Gómez" },
};

/** Un reloj fijo: el 26 de diciembre de 2026 a mediodía en Madrid. */
const RELOJ = () => new Date("2026-12-26T11:00:00Z");

let app: FastifyInstance;
let almacen: Almacen;

/** El servidor con equipos (para dar de alta) y prestamos; la persona sale del token, como hace app/server.ts tras verificarlo. */
async function servidor(rutasDePrestamos = rutas): Promise<FastifyInstance> {
  const instancia = Fastify();
  instancia.decorateRequest("persona", null);
  instancia.addHook("onRequest", (request, _reply, done) => {
    const token = /^Bearer (\S+)$/.exec(request.headers.authorization ?? "")?.[1] ?? "";
    request.persona = PERSONAS[token] ?? null;
    done();
  });
  await instancia.register(rutasDeEquipos, { almacen });
  await instancia.register(rutasDePrestamos, { almacen });
  return instancia;
}

async function alta(nombre: string): Promise<string> {
  const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { authorization: "Bearer token-it" }, payload: { nombre } });
  return respuesta.json<{ id: string }>().id;
}

const consultar = (token?: string) =>
  app.inject({ method: "GET", url: "/api/equipos", headers: token ? { authorization: `Bearer ${token}` } : {} });

const guardarEstado = (documento: DocumentoEstadoEquipo) => almacen.guardar(ESTADOS, documento.equipoId, documento);

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "it@empresa.com");
  almacen = almacenEnMemoria();
  app = await servidor();
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

describe("GET /api/equipos (HU-ACC-01)", () => {
  it("un empleado con sesión recibe 200 con la lista de equipos (criterio 1)", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await consultar("token-luis");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("sin equipos dados de alta responde 200 con la lista vacía", async () => {
    const respuesta = await consultar("token-luis");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("sin persona en la petición responde 401 «Inicia sesión con Google.» y ningún equipo", async () => {
    await alta("Portátil 07");
    const respuesta = await consultar();
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("GET /api/equipos con su estado (HU-SOL-01)", () => {
  it("enseña el disponible y el prestado con su persona y su devolución; cada equipo lleva id, nombre y estado (criterio 1)", async () => {
    const portatil = await alta("Portátil 07");
    const proyector = await alta("Proyector 02");
    await guardarEstado({ equipoId: proyector, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await consultar("token-luis");
    expect(respuesta.statusCode).toBe(200);
    const equipos = respuesta.json<{ id: string; nombre: string; estado: string }[]>();
    expect(equipos).toContainEqual({ id: portatil, nombre: "Portátil 07", estado: "disponible" });
    expect(equipos).toContainEqual({ id: proyector, nombre: "Proyector 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    for (const equipo of equipos) {
      expect(typeof equipo.id).toBe("string");
      expect(typeof equipo.nombre).toBe("string");
      expect(typeof equipo.estado).toBe("string");
    }
  });

  it("un equipo disponible no trae persona ni fecha de devolución (criterio 2)", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await consultar("token-luis");
    const [equipo] = respuesta.json<Record<string, unknown>[]>();
    expect(equipo).toEqual({ id: portatil, nombre: "Portátil 07", estado: "disponible" });
    expect(equipo).not.toHaveProperty("persona");
    expect(equipo).not.toHaveProperty("devolucion");
  });

  it("enseña el reservado con su persona y su devolución (criterio 3)", async () => {
    const portatil = await alta("Portátil 08");
    await guardarEstado({ equipoId: portatil, estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await consultar("token-luis");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: portatil, nombre: "Portátil 08", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("sin una sesión válida recibe 401 «Inicia sesión con Google.» y ningún equipo (criterio 4)", async () => {
    await alta("Portátil 07");
    const respuesta = await consultar("token-caducado");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("listarEquiposConEstado", () => {
  it("da cada equipo con su estado; persona y devolución solo si está reservado o prestado", async () => {
    const portatil = await alta("Portátil 07");
    const reservado = await alta("Portátil 08");
    const proyector = await alta("Proyector 02");
    await guardarEstado({ equipoId: reservado, estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    await guardarEstado({ equipoId: proyector, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(await listarEquiposConEstado(almacen)).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "disponible" },
      { id: reservado, nombre: "Portátil 08", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
      { id: proyector, nombre: "Proyector 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("un estado guardado como disponible no enseña persona ni devolución", async () => {
    const id = await alta("Monitor 03");
    await guardarEstado({ equipoId: id, estado: "disponible", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" });
    expect(await listarEquiposConEstado(almacen)).toEqual([{ id, nombre: "Monitor 03", estado: "disponible" }]);
  });

  it("ordena por nombre", async () => {
    await alta("Proyector 02");
    await alta("Monitor 03");
    await alta("Portátil 07");
    expect((await listarEquiposConEstado(almacen)).map((e) => e.nombre)).toEqual(["Monitor 03", "Portátil 07", "Proyector 02"]);
  });
});

describe("GET /api/prestamos/vencidos solo para IT (HU-ACC-02)", () => {
  const consultarVencidos = (token?: string) =>
    app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: token ? { authorization: `Bearer ${token}` } : {} });

  beforeEach(async () => {
    await app.close();
    app = await servidor(crearRutas(RELOJ));
  });

  it("un empleado que no está en CORREOS_IT recibe 403 «Solo IT puede hacer esto.» (criterio 3)", async () => {
    const id = await alta("Portátil 07");
    await guardarEstado({ equipoId: id, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" });
    const respuesta = await consultarVencidos("token-luis");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin persona en la petición responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await consultarVencidos();
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("una Cuenta de IT recibe 200 con los préstamos vencidos", async () => {
    const id = await alta("Portátil 07");
    await guardarEstado({ equipoId: id, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" });
    const respuesta = await consultarVencidos("token-it");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" }]);
  });

  it("una Cuenta de IT entra aunque el correo de la sesión cambie las mayúsculas", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
    const respuesta = await consultarVencidos("token-it-mayusculas");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("lee CORREOS_IT en cada petición: sin la cuenta en la lista, IT recibe 403", async () => {
    vi.stubEnv("CORREOS_IT", "inventario@empresa.com");
    const respuesta = await consultarVencidos("token-it");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });
});

describe("esCuentaDeIt", () => {
  it("compara sin distinguir mayúsculas ni espacios alrededor de cada correo de la lista", () => {
    expect(esCuentaDeIt("IT@empresa.com", "it@empresa.com,inventario@empresa.com")).toBe(true);
    expect(esCuentaDeIt("inventario@empresa.com", " it@empresa.com , Inventario@Empresa.com ")).toBe(true);
  });

  it("no es de IT un correo fuera de la lista, sin correo o sin lista", () => {
    expect(esCuentaDeIt("luis.gomez@empresa.com", "it@empresa.com")).toBe(false);
    expect(esCuentaDeIt(undefined, "it@empresa.com")).toBe(false);
    expect(esCuentaDeIt("", ",")).toBe(false);
    expect(esCuentaDeIt("it@empresa.com", undefined)).toBe(false);
  });
});

describe("listarVencidos", () => {
  it("da los prestados con devolución anterior a hoy, del más antiguo al más reciente", async () => {
    const reciente = await alta("Monitor 03");
    const antiguo = await alta("Portátil 07");
    const hoy = await alta("Proyector 02");
    const futuro = await alta("Portátil 08");
    const reservado = await alta("Portátil 09");
    await guardarEstado({ equipoId: reciente, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2026-12-20" });
    await guardarEstado({ equipoId: antiguo, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" });
    await guardarEstado({ equipoId: hoy, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2026-12-26" });
    await guardarEstado({ equipoId: futuro, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    await guardarEstado({ equipoId: reservado, estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" });
    expect(await listarVencidos(almacen, RELOJ)).toEqual([
      { id: antiguo, nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" },
      { id: reciente, nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2026-12-20" },
    ]);
  });
});

describe("diaEnMadrid", () => {
  it("da el día en Madrid, no el de UTC", () => {
    expect(diaEnMadrid(new Date("2026-12-25T23:30:00Z"))).toBe("2026-12-26");
    expect(diaEnMadrid(new Date("2026-07-01T21:59:00Z"))).toBe("2026-07-01");
    expect(diaEnMadrid(new Date("2026-07-01T22:00:00Z"))).toBe("2026-07-02");
  });
});
