import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import {
  diaEnMadrid,
  esCuentaDeIt,
  esFechaValida,
  ESTADOS,
  listarVencidos,
  obtenerHistorial,
  PRESTAMOS,
  validarDevolucionDeSolicitud,
  validarPrestamoEnMostrador,
  type DocumentoEstadoEquipo,
  type DocumentoPrestamo,
} from "./prestamos.js";
import { crearRutas, listarEquiposConEstado, rutas } from "./index.js";

const PERSONAS: Record<string, { email: string; nombre: string }> = {
  "token-it": { email: "it@empresa.com", nombre: "IT" },
  "token-it-mayusculas": { email: "IT@empresa.com", nombre: "IT" },
  "token-luis": { email: "luis.gomez@empresa.com", nombre: "Luis Gómez" },
  "token-ana": { email: "ana.perez@empresa.com", nombre: "Ana Pérez" },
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

  it("el inventario de IT recibe los equipos por nombre, sin poner primero los disponibles (criterio 8, cambio C-003)", async () => {
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 03");
    await guardarEstado({ equipoId: monitor, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await consultar("token-it");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: monitor, nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
      { id: portatil, nombre: "Portátil 07", estado: "disponible" },
    ]);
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

describe("POST /api/equipos/{id}/solicitud (HU-SOL-02)", () => {
  const pedir = (id: string, cuerpo: unknown, token = "token-luis") =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: token ? { authorization: `Bearer ${token}` } : {}, payload: cuerpo as object });

  beforeEach(async () => {
    await app.close();
    app = await servidor(crearRutas(RELOJ));
  });

  it("un empleado pide un equipo disponible y queda reservado a su nombre con la devolución (criterio 1)", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await pedir(id, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    expect((await consultar("token-luis")).json()).toEqual([
      { id, nombre: "Portátil 07", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("abre el préstamo del equipo, reservado, con la persona, la devolución y el momento en que empezó", async () => {
    const id = await alta("Portátil 07");
    await pedir(id, { devolucion: "2099-11-20" });
    const prestamos = await almacen.listar<DocumentoPrestamo>(PRESTAMOS);
    expect(prestamos).toEqual([
      { id: expect.any(String) as string, equipoId: id, persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "reservado", inicio: "2026-12-26T11:00:00.000Z" },
    ]);
    const estado = await almacen.obtener<DocumentoEstadoEquipo>(ESTADOS, id);
    expect(estado?.prestamoId).toBe(prestamos[0]?.id);
  });

  it("se puede pedir con la devolución de hoy en Madrid", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await pedir(id, { devolucion: "2026-12-26" });
    expect(respuesta.statusCode).toBe(201);
  });

  it("con una devolución anterior a hoy en Madrid recibe 400 «La fecha de devolución ya ha pasado» (criterio 2)", async () => {
    const id = await alta("Portátil 07");
    for (const devolucion of ["2026-12-20", "2020-11-20"]) {
      const respuesta = await pedir(id, { devolucion });
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
    }
    expect((await consultar("token-luis")).json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("con una fecha que no existe o no es AAAA-MM-DD recibe 400 «La fecha de devolución no es válida» (criterio 3)", async () => {
    const id = await alta("Portátil 07");
    for (const devolucion of ["2026-02-30", "20/11/2099", "2099-11-20T10:00:00Z", 20991120]) {
      const respuesta = await pedir(id, { devolucion });
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    }
  });

  it("sin fecha de devolución recibe 400 «Falta la fecha de devolución» (criterio 4)", async () => {
    const id = await alta("Portátil 07");
    for (const cuerpo of [{}, { devolucion: "" }, { devolucion: null }]) {
      const respuesta = await pedir(id, cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
    }
  });

  it("un equipo reservado a otra persona recibe 409 «El equipo no está disponible» y sigue a su nombre (criterio 5)", async () => {
    const id = await alta("Portátil 07");
    expect((await pedir(id, { devolucion: "2099-11-20" }, "token-ana")).statusCode).toBe(201);
    const respuesta = await pedir(id, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect((await consultar("token-luis")).json()).toEqual([
      { id, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("un equipo prestado recibe 409 «El equipo no está disponible»", async () => {
    const id = await alta("Portátil 07");
    await guardarEstado({ equipoId: id, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await pedir(id, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("con dos solicitudes a la vez, una recibe 201 y la otra 409, y el equipo queda reservado a una sola persona (criterio 6)", async () => {
    const id = await alta("Portátil 07");
    const respuestas = await Promise.all([pedir(id, { devolucion: "2099-11-20" }, "token-ana"), pedir(id, { devolucion: "2099-11-20" }, "token-luis")]);
    const codigos = respuestas.map((r) => r.statusCode).sort((a, b) => a - b);
    expect(codigos).toEqual([201, 409]);
    const ganadora = respuestas.find((r) => r.statusCode === 201)?.json<{ persona: string }>().persona;
    const perdedora = respuestas.find((r) => r.statusCode === 409);
    expect(perdedora?.json()).toEqual({ error: "El equipo no está disponible" });
    expect((await consultar("token-luis")).json()).toEqual([{ id, nombre: "Portátil 07", estado: "reservado", persona: ganadora, devolucion: "2099-11-20" }]);
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });

  it("un equipo que no existe recibe 404 «No existe el equipo» (criterio 7)", async () => {
    const respuesta = await pedir("no-existe", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
    expect(await almacen.listar(PRESTAMOS)).toEqual([]);
  });

  it("sin persona en la petición responde 401 «Inicia sesión con Google.» y no reserva nada", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await pedir(id, { devolucion: "2099-11-20" }, "");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(await almacen.listar(PRESTAMOS)).toEqual([]);
  });
});

describe("POST /api/equipos/{id}/entrega (HU-PRE-02)", () => {
  const entregar = (id: string, token = "token-it") =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: token ? { authorization: `Bearer ${token}` } : {} });
  const pedir = (id: string) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: "Bearer token-luis" }, payload: { devolucion: "2099-11-20" } });

  beforeEach(async () => {
    await app.close();
    app = await servidor(crearRutas(RELOJ));
  });

  it("un técnico de IT entrega el equipo reservado y queda prestado con la misma persona y devolución (criterio 1)", async () => {
    const id = await alta("Portátil 07");
    expect((await pedir(id)).statusCode).toBe(201);
    const respuesta = await entregar(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    expect((await consultar("token-it")).json()).toEqual([
      { id, nombre: "Portátil 07", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("el préstamo del equipo pasa a prestado y sigue siendo el préstamo en curso", async () => {
    const id = await alta("Portátil 07");
    await pedir(id);
    await entregar(id);
    const prestamos = await almacen.listar<DocumentoPrestamo>(PRESTAMOS);
    expect(prestamos).toHaveLength(1);
    expect(prestamos[0]).toMatchObject({ equipoId: id, persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "prestado" });
    expect((await almacen.obtener<DocumentoEstadoEquipo>(ESTADOS, id))?.prestamoId).toBe(prestamos[0]?.id);
  });

  it("un equipo disponible recibe 409 «El equipo no está reservado» y sigue disponible (criterio 2)", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await entregar(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    expect((await consultar("token-it")).json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("un equipo ya prestado recibe 409 «El equipo no está reservado»", async () => {
    const id = await alta("Portátil 07");
    await pedir(id);
    expect((await entregar(id)).statusCode).toBe(200);
    const respuesta = await entregar(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("un equipo que no existe recibe 404 «No existe el equipo» (criterio 3)", async () => {
    const respuesta = await entregar("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un empleado que no es de IT recibe 403 «Solo IT puede hacer esto.» y el equipo sigue reservado", async () => {
    const id = await alta("Portátil 07");
    await pedir(id);
    const respuesta = await entregar(id, "token-luis");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await consultar("token-it")).json<{ estado: string }[]>()[0]?.estado).toBe("reservado");
  });

  it("sin persona en la petición responde 401 «Inicia sesión con Google.»", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await entregar(id, "");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("POST /api/equipos/{id}/anulacion (HU-SOL-03)", () => {
  const anular = (id: string, token = "token-luis") =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/anulacion`, headers: token ? { authorization: `Bearer ${token}` } : {} });
  const pedir = (id: string, token = "token-luis") =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: `Bearer ${token}` }, payload: { devolucion: "2099-11-20" } });
  const entregar = (id: string) => app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: { authorization: "Bearer token-it" } });
  const historial = (id: string) => app.inject({ method: "GET", url: `/api/equipos/${id}/historial`, headers: { authorization: "Bearer token-it" } });

  beforeEach(async () => {
    await app.close();
    app = await servidor(crearRutas(RELOJ));
  });

  it("quien hizo la reserva la anula y recibe 200 con el equipo disponible, sin persona ni devolución (criterio 1)", async () => {
    const id = await alta("Portátil 07");
    expect((await pedir(id)).statusCode).toBe(201);
    const respuesta = await anular(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "disponible" });
    expect((await consultar("token-luis")).json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("con la reserva anulada, otra persona lo pide y queda reservado a su nombre (criterio 2)", async () => {
    const id = await alta("Portátil 07");
    await pedir(id);
    expect((await anular(id)).statusCode).toBe(200);
    const respuesta = await pedir(id, "token-ana");
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toMatchObject({ id, estado: "reservado", persona: "ana.perez@empresa.com" });
  });

  it("la reserva anulada se borra y no aparece en el historial (criterio 4)", async () => {
    const id = await alta("Portátil 07");
    await pedir(id);
    await anular(id);
    expect(await almacen.listar(PRESTAMOS)).toEqual([]);
    const respuesta = await historial(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("anula aunque el correo de la sesión cambie las mayúsculas", async () => {
    const id = await alta("Portátil 07");
    await guardarEstado({ equipoId: id, estado: "reservado", persona: "Luis.Gomez@Empresa.com", devolucion: "2099-11-20" });
    expect((await anular(id)).statusCode).toBe(200);
  });

  it("la reserva de otra persona recibe 403 «Solo puede anular la reserva quien la hizo» y sigue a su nombre (criterio 5)", async () => {
    const id = await alta("Portátil 07");
    await pedir(id, "token-ana");
    const respuesta = await anular(id);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo puede anular la reserva quien la hizo" });
    expect((await consultar("token-luis")).json()).toEqual([
      { id, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("un técnico de IT recibe 403 «Solo puede anular la reserva quien la hizo» y sigue a su nombre (criterio 6)", async () => {
    const id = await alta("Portátil 07");
    await pedir(id, "token-ana");
    const respuesta = await anular(id, "token-it");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo puede anular la reserva quien la hizo" });
    expect((await consultar("token-it")).json<{ persona: string; estado: string }[]>()[0]).toMatchObject({ estado: "reservado", persona: "ana.perez@empresa.com" });
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });

  it("un equipo ya entregado recibe 409 «El equipo no está reservado» y sigue prestado a su nombre (criterio 7)", async () => {
    const id = await alta("Portátil 07");
    await pedir(id);
    expect((await entregar(id)).statusCode).toBe(200);
    const respuesta = await anular(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    expect((await consultar("token-luis")).json()).toEqual([
      { id, nombre: "Portátil 07", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("un equipo disponible recibe 409 «El equipo no está reservado» (criterio 8)", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await anular(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("con la anulación y la entrega a la vez, una recibe 200 y la otra 409, y el equipo queda como dejó la que salió bien (criterio 9)", async () => {
    const id = await alta("Portátil 07");
    await pedir(id);
    const respuestas = await Promise.all([anular(id), entregar(id)]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([200, 409]);
    const ganadora = respuestas.find((r) => r.statusCode === 200)?.json<{ estado: string }>();
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está reservado" });
    const esperado =
      ganadora?.estado === "prestado"
        ? { id, nombre: "Portátil 07", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }
        : { id, nombre: "Portátil 07", estado: "disponible" };
    expect((await consultar("token-luis")).json()).toEqual([esperado]);
  });

  it("un equipo que no existe recibe 404 «No existe el equipo» (criterio 10)", async () => {
    const respuesta = await anular("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("sin persona en la petición responde 401 «Inicia sesión con Google.» y la reserva sigue", async () => {
    const id = await alta("Portátil 07");
    await pedir(id);
    const respuesta = await anular(id, "");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect((await consultar("token-luis")).json<{ estado: string }[]>()[0]?.estado).toBe("reservado");
  });
});

describe("POST /api/equipos/{id}/prestamo (HU-PRE-03)", () => {
  const prestar = (id: string, cuerpo: unknown, token = "token-it") =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, headers: token ? { authorization: `Bearer ${token}` } : {}, payload: cuerpo as object });
  const pedir = (id: string) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: "Bearer token-luis" }, payload: { devolucion: "2099-11-20" } });
  const vencidos = () => app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: { authorization: "Bearer token-it" } });

  beforeEach(async () => {
    await app.close();
    app = await servidor(crearRutas(RELOJ));
  });

  it("un técnico de IT presta un equipo disponible y queda prestado con la persona y la devolución (criterio 1)", async () => {
    const id = await alta("Monitor 03");
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect((await consultar("token-it")).json()).toEqual([
      { id, nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("abre el préstamo del equipo, prestado, con la persona, la devolución y el momento en que empezó", async () => {
    const id = await alta("Monitor 03");
    await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const prestamos = await almacen.listar<DocumentoPrestamo>(PRESTAMOS);
    expect(prestamos).toEqual([
      { id: expect.any(String) as string, equipoId: id, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado", inicio: "2026-12-26T11:00:00.000Z" },
    ]);
    expect((await almacen.obtener<DocumentoEstadoEquipo>(ESTADOS, id))?.prestamoId).toBe(prestamos[0]?.id);
  });

  it("con una devolución anterior a hoy recibe 201 y el equipo aparece entre los préstamos vencidos (criterio 2)", async () => {
    const id = await alta("Monitor 03");
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2026-12-20" });
    expect(respuesta.statusCode).toBe(201);
    expect((await vencidos()).json()).toEqual([{ id, nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2026-12-20" }]);
  });

  it("sin persona recibe 400 «Faltan la persona o la fecha de devolución» y el equipo sigue disponible (criterio 3)", async () => {
    const id = await alta("Monitor 03");
    for (const cuerpo of [{ devolucion: "2099-11-20" }, { persona: "", devolucion: "2099-11-20" }, { persona: "  ", devolucion: "2099-11-20" }, { persona: 7, devolucion: "2099-11-20" }]) {
      const respuesta = await prestar(id, cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    }
    expect((await consultar("token-it")).json()).toEqual([{ id, nombre: "Monitor 03", estado: "disponible" }]);
  });

  it("con una fecha que no existe o no es AAAA-MM-DD recibe 400 «La fecha de devolución no es válida» (criterio 4)", async () => {
    const id = await alta("Monitor 03");
    for (const devolucion of ["2026-02-30", "20/11/2099", 20991120]) {
      const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion });
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    }
    expect(await almacen.listar(PRESTAMOS)).toEqual([]);
  });

  it("con una solicitud y un préstamo a la vez, uno recibe 201 y el otro 409, y el equipo queda a nombre de una sola persona (criterio 5)", async () => {
    const id = await alta("Monitor 03");
    const respuestas = await Promise.all([pedir(id), prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" })]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
    const ganadora = respuestas.find((r) => r.statusCode === 201)?.json<{ persona: string }>().persona;
    expect((await consultar("token-it")).json<{ persona: string }[]>()[0]?.persona).toBe(ganadora);
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });

  it("con dos préstamos a la vez, uno recibe 201 y el otro 409, y el equipo queda a nombre de una sola persona (criterio 6)", async () => {
    const id = await alta("Monitor 03");
    const respuestas = await Promise.all([
      prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }),
      prestar(id, { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }),
    ]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
    const ganadora = respuestas.find((r) => r.statusCode === 201)?.json<{ persona: string }>().persona;
    expect((await consultar("token-it")).json()).toEqual([{ id, nombre: "Monitor 03", estado: "prestado", persona: ganadora, devolucion: "2099-11-20" }]);
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });

  it("un equipo que no existe recibe 404 «No existe el equipo» (criterio 7)", async () => {
    const respuesta = await prestar("no-existe", { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
    expect(await almacen.listar(PRESTAMOS)).toEqual([]);
  });

  it("sin fecha de devolución recibe 400 «Faltan la persona o la fecha de devolución» (criterio 8)", async () => {
    const id = await alta("Monitor 03");
    for (const cuerpo of [{ persona: "ana.perez@empresa.com" }, { persona: "ana.perez@empresa.com", devolucion: "" }, {}]) {
      const respuesta = await prestar(id, cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    }
  });

  it("un equipo reservado a otra persona recibe 409 «El equipo no está disponible» y sigue reservado (criterio 9)", async () => {
    const id = await alta("Monitor 03");
    expect((await pedir(id)).statusCode).toBe(201);
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect((await consultar("token-it")).json()).toEqual([
      { id, nombre: "Monitor 03", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("un equipo prestado a otra persona recibe 409 «El equipo no está disponible» y sigue a su nombre (criterio 10)", async () => {
    const id = await alta("Monitor 03");
    expect((await prestar(id, { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect((await consultar("token-it")).json<{ persona: string }[]>()[0]?.persona).toBe("luis.gomez@empresa.com");
  });

  it("un empleado que no es de IT recibe 403 «Solo IT puede hacer esto.» y el equipo sigue disponible", async () => {
    const id = await alta("Monitor 03");
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, "token-luis");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await consultar("token-it")).json<{ estado: string }[]>()[0]?.estado).toBe("disponible");
  });

  it("sin persona en la petición responde 401 «Inicia sesión con Google.»", async () => {
    const id = await alta("Monitor 03");
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, "");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("POST /api/equipos/{id}/devolucion (HU-PRE-04)", () => {
  const devolver = (id: string, token = "token-it") =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: token ? { authorization: `Bearer ${token}` } : {} });
  const prestar = (id: string) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, headers: { authorization: "Bearer token-it" }, payload: { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" } });
  const pedir = (id: string) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: "Bearer token-ana" }, payload: { devolucion: "2099-11-20" } });

  beforeEach(async () => {
    await app.close();
    app = await servidor(crearRutas(RELOJ));
  });

  it("un técnico de IT apunta la devolución y el equipo queda disponible, sin persona ni devolución (criterio 1)", async () => {
    const id = await alta("Monitor 03");
    expect((await prestar(id)).statusCode).toBe(201);
    const respuesta = await devolver(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Monitor 03", estado: "disponible" });
    expect((await consultar("token-it")).json()).toEqual([{ id, nombre: "Monitor 03", estado: "disponible" }]);
  });

  it("el préstamo queda devuelto y el equipo se puede volver a prestar", async () => {
    const id = await alta("Monitor 03");
    await prestar(id);
    await devolver(id);
    expect(await almacen.listar<DocumentoPrestamo>(PRESTAMOS)).toEqual([
      expect.objectContaining({ equipoId: id, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "devuelto" }),
    ]);
    expect((await almacen.obtener<DocumentoEstadoEquipo>(ESTADOS, id))?.prestamoId).toBeUndefined();
    expect((await prestar(id)).statusCode).toBe(201);
  });

  it("un equipo prestado tras una entrega también se devuelve", async () => {
    const id = await alta("Monitor 03");
    await pedir(id);
    expect((await app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: { authorization: "Bearer token-it" } })).statusCode).toBe(200);
    const respuesta = await devolver(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Monitor 03", estado: "disponible" });
  });

  it("un equipo reservado recibe 409 «El equipo no está prestado» y sigue reservado (criterio 2)", async () => {
    const id = await alta("Monitor 03");
    expect((await pedir(id)).statusCode).toBe(201);
    const respuesta = await devolver(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
    expect((await consultar("token-it")).json()).toEqual([
      { id, nombre: "Monitor 03", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("un equipo disponible recibe 409 «El equipo no está prestado»", async () => {
    const id = await alta("Monitor 03");
    const respuesta = await devolver(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("un equipo ya devuelto recibe 409 «El equipo no está prestado»", async () => {
    const id = await alta("Monitor 03");
    await prestar(id);
    expect((await devolver(id)).statusCode).toBe(200);
    const respuesta = await devolver(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("un equipo que no existe recibe 404 «No existe el equipo» (criterio 3)", async () => {
    const respuesta = await devolver("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un empleado que no es de IT recibe 403 «Solo IT puede hacer esto.» y el equipo sigue prestado", async () => {
    const id = await alta("Monitor 03");
    await prestar(id);
    const respuesta = await devolver(id, "token-luis");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await consultar("token-it")).json<{ estado: string }[]>()[0]?.estado).toBe("prestado");
  });

  it("sin persona en la petición responde 401 «Inicia sesión con Google.»", async () => {
    const id = await alta("Monitor 03");
    const respuesta = await devolver(id, "");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("GET /api/prestamos/vencidos (HU-CON-01)", () => {
  /** Un reloj que el test mueve: los préstamos se hacen un día y los vencidos se consultan otro. */
  let ahora: Date;
  const vencidos = () => app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: { authorization: "Bearer token-it" } });
  const prestar = (id: string, persona: string, devolucion: string) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, headers: { authorization: "Bearer token-it" }, payload: { persona, devolucion } });
  const pedir = (id: string, devolucion: string) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: "Bearer token-luis" }, payload: { devolucion } });

  beforeEach(async () => {
    ahora = new Date("2026-12-01T11:00:00Z");
    await app.close();
    app = await servidor(crearRutas(() => ahora));
  });

  it("enseña primero el Portátil 07 y después el Monitor 03, cada uno con su persona; cada elemento lleva id, nombre, persona y devolucion (criterio 1)", async () => {
    const monitor = await alta("Monitor 03");
    const portatil = await alta("Portátil 07");
    expect((await prestar(monitor, "ana.perez@empresa.com", "2026-12-20")).statusCode).toBe(201);
    expect((await prestar(portatil, "luis.gomez@empresa.com", "2026-12-10")).statusCode).toBe(201);
    ahora = new Date("2026-12-26T11:00:00Z");
    const respuesta = await vencidos();
    expect(respuesta.statusCode).toBe(200);
    const lista = respuesta.json<Record<string, unknown>[]>();
    expect(lista).toEqual([
      { id: portatil, nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2026-12-10" },
      { id: monitor, nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2026-12-20" },
    ]);
    for (const vencido of lista) expect(Object.keys(vencido).sort()).toEqual(["devolucion", "id", "nombre", "persona"]);
  });

  it("la respuesta sigue sin los días de retraso: el Monitor 03 lleva solo id, nombre, persona y devolucion (criterio 7, cambio C-002)", async () => {
    const monitor = await alta("Monitor 03");
    expect((await prestar(monitor, "ana.perez@empresa.com", "2026-12-20")).statusCode).toBe(201);
    ahora = new Date("2026-12-26T11:00:00Z");
    const respuesta = await vencidos();
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toStrictEqual([{ id: monitor, nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2026-12-20" }]);
  });

  it("un préstamo que vence hoy no aparece (criterio 2)", async () => {
    ahora = new Date("2026-12-26T11:00:00Z");
    const proyector = await alta("Proyector 02");
    expect((await prestar(proyector, "ana.perez@empresa.com", "2026-12-26")).statusCode).toBe(201);
    const respuesta = await vencidos();
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("un equipo reservado con la devolución pasada no aparece, porque no está prestado (criterio 3)", async () => {
    ahora = new Date("2026-11-20T11:00:00Z");
    const portatil = await alta("Portátil 08");
    expect((await pedir(portatil, "2026-12-01")).statusCode).toBe(201);
    ahora = new Date("2026-12-26T11:00:00Z");
    const respuesta = await vencidos();
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("un equipo devuelto deja de aparecer", async () => {
    const monitor = await alta("Monitor 03");
    await prestar(monitor, "ana.perez@empresa.com", "2026-12-20");
    ahora = new Date("2026-12-26T11:00:00Z");
    await app.inject({ method: "POST", url: `/api/equipos/${monitor}/devolucion`, headers: { authorization: "Bearer token-it" } });
    expect((await vencidos()).json()).toEqual([]);
  });

  it("«hoy» es el día en Madrid: pasada la medianoche de Madrid, lo que vencía ayer ya aparece", async () => {
    const monitor = await alta("Monitor 03");
    await prestar(monitor, "ana.perez@empresa.com", "2026-12-25");
    ahora = new Date("2026-12-25T22:30:00Z");
    expect((await vencidos()).json()).toEqual([]);
    ahora = new Date("2026-12-25T23:30:00Z");
    expect((await vencidos()).json()).toEqual([{ id: monitor, nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2026-12-25" }]);
  });
});

describe("GET /api/equipos/{id}/historial (HU-CON-02)", () => {
  /** Un reloj que avanza un minuto en cada lectura, para que cada préstamo empiece después del anterior. */
  let ahora: number;
  const historial = (id: string, token = "token-it") =>
    app.inject({ method: "GET", url: `/api/equipos/${id}/historial`, headers: token ? { authorization: `Bearer ${token}` } : {} });
  const prestar = (id: string, persona: string, devolucion: string) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, headers: { authorization: "Bearer token-it" }, payload: { persona, devolucion } });
  const devolver = (id: string) => app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: { authorization: "Bearer token-it" } });
  const pedir = (id: string, token: string, devolucion: string) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: `Bearer ${token}` }, payload: { devolucion } });

  beforeEach(async () => {
    ahora = new Date("2026-11-01T11:00:00Z").getTime();
    await app.close();
    app = await servidor(
      crearRutas(() => {
        ahora += 60_000;
        return new Date(ahora);
      }),
    );
  });

  it("enseña primero la reserva de Luis y después el préstamo devuelto de Ana (criterio 1)", async () => {
    const id = await alta("Portátil 07");
    expect((await prestar(id, "ana.perez@empresa.com", "2026-11-10")).statusCode).toBe(201);
    expect((await devolver(id)).statusCode).toBe(200);
    expect((await pedir(id, "token-luis", "2099-11-20")).statusCode).toBe(201);
    const respuesta = await historial(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
      { persona: "ana.perez@empresa.com", devolucion: "2026-11-10", estado: "devuelto" },
    ]);
  });

  it("enseña primero el préstamo en curso de Ana, prestado (criterio 2)", async () => {
    const id = await alta("Monitor 03");
    expect((await prestar(id, "ana.perez@empresa.com", "2099-11-20")).statusCode).toBe(201);
    const respuesta = await historial(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado" }]);
  });

  it("con dos préstamos devueltos del mismo día, enseña primero el que empezó más tarde", async () => {
    const id = await alta("Portátil 07");
    ahora = new Date("2026-11-10T08:00:00Z").getTime();
    expect((await prestar(id, "ana.perez@empresa.com", "2026-11-10")).statusCode).toBe(201);
    expect((await devolver(id)).statusCode).toBe(200);
    ahora = new Date("2026-11-10T15:00:00Z").getTime();
    expect((await prestar(id, "luis.gomez@empresa.com", "2026-11-10")).statusCode).toBe(201);
    expect((await devolver(id)).statusCode).toBe(200);
    expect((await historial(id)).json()).toEqual([
      { persona: "luis.gomez@empresa.com", devolucion: "2026-11-10", estado: "devuelto" },
      { persona: "ana.perez@empresa.com", devolucion: "2026-11-10", estado: "devuelto" },
    ]);
  });

  it("un préstamo entregado sale como prestado", async () => {
    const id = await alta("Monitor 03");
    await pedir(id, "token-ana", "2099-11-20");
    await app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: { authorization: "Bearer token-it" } });
    expect((await historial(id)).json()).toEqual([{ persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado" }]);
  });

  it("solo enseña los préstamos de ese equipo, y uno sin préstamos responde la lista vacía", async () => {
    const monitor = await alta("Monitor 03");
    const portatil = await alta("Portátil 07");
    await prestar(monitor, "ana.perez@empresa.com", "2099-11-20");
    expect((await historial(portatil)).json()).toEqual([]);
    expect((await historial(monitor)).json()).toHaveLength(1);
  });

  it("un equipo que no existe recibe 404 «No existe el equipo» (criterio 3)", async () => {
    const respuesta = await historial("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un empleado que no es de IT recibe 403 «Solo IT puede hacer esto.»", async () => {
    const id = await alta("Monitor 03");
    const respuesta = await historial(id, "token-luis");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin persona en la petición responde 401 «Inicia sesión con Google.»", async () => {
    const id = await alta("Monitor 03");
    const respuesta = await historial(id, "");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("obtenerHistorial", () => {
  it("con el mismo inicio, el préstamo en curso va antes que el devuelto", async () => {
    const id = await alta("Portátil 07");
    const inicio = "2026-11-01T11:00:00.000Z";
    const devuelto: DocumentoPrestamo = { id: "p1", equipoId: id, persona: "ana.perez@empresa.com", devolucion: "2026-11-10", estado: "devuelto", inicio };
    const enCurso: DocumentoPrestamo = { id: "p2", equipoId: id, persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "reservado", inicio };
    await almacen.guardar(PRESTAMOS, devuelto.id, devuelto);
    await almacen.guardar(PRESTAMOS, enCurso.id, enCurso);
    expect((await obtenerHistorial(almacen, id)).map((e) => e.estado)).toEqual(["reservado", "devuelto"]);
  });
});

describe("validarPrestamoEnMostrador", () => {
  it("acepta una fecha anterior a hoy y quita los espacios alrededor de la persona", () => {
    expect(validarPrestamoEnMostrador(" ana.perez@empresa.com ", "2020-11-20")).toEqual({ persona: "ana.perez@empresa.com", devolucion: "2020-11-20" });
  });

  it("sin persona ni fecha da «Faltan la persona o la fecha de devolución» antes de mirar si la fecha es válida", () => {
    expect(() => validarPrestamoEnMostrador(undefined, "2026-02-30")).toThrow("Faltan la persona o la fecha de devolución");
    expect(() => validarPrestamoEnMostrador("ana.perez@empresa.com", null)).toThrow("Faltan la persona o la fecha de devolución");
  });
});

describe("validarDevolucionDeSolicitud", () => {
  it("compara con el día en Madrid, no con el de UTC", () => {
    const casiMedianoche = () => new Date("2026-12-25T23:30:00Z");
    expect(() => validarDevolucionDeSolicitud("2026-12-25", casiMedianoche)).toThrow("La fecha de devolución ya ha pasado");
    expect(validarDevolucionDeSolicitud("2026-12-26", casiMedianoche)).toBe("2026-12-26");
  });
});

describe("esFechaValida", () => {
  it("acepta AAAA-MM-DD de un día que existe", () => {
    expect(esFechaValida("2099-11-20")).toBe(true);
    expect(esFechaValida("2028-02-29")).toBe(true);
  });

  it("rechaza los días que no existen y otros formatos", () => {
    expect(esFechaValida("2026-02-30")).toBe(false);
    expect(esFechaValida("2027-02-29")).toBe(false);
    expect(esFechaValida("2099-13-01")).toBe(false);
    expect(esFechaValida("2099-11-00")).toBe(false);
    expect(esFechaValida("2099-1-20")).toBe(false);
    expect(esFechaValida("20/11/2099")).toBe(false);
  });
});

describe("diaEnMadrid", () => {
  it("da el día en Madrid, no el de UTC", () => {
    expect(diaEnMadrid(new Date("2026-12-25T23:30:00Z"))).toBe("2026-12-26");
    expect(diaEnMadrid(new Date("2026-07-01T21:59:00Z"))).toBe("2026-07-01");
    expect(diaEnMadrid(new Date("2026-07-01T22:00:00Z"))).toBe("2026-07-02");
  });
});
