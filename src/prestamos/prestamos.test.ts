import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { verificadorGoogle, type Persona } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { crearServidor } from "../../app/server.js";
import { rutas } from "./index.js";
import {
  correosDeIT,
  devolucionDe,
  esDeIT,
  esFechaValida,
  hoyEnMadrid,
  listarEquipos,
  listarVencidos,
  devolverEquipo,
  pedirEquipo,
  prestarEquipo,
  sinPermisoDeIT,
} from "./prestamos.js";

interface DatosDelToken {
  aud: string;
  email: string;
  email_verified: boolean;
  name?: string;
}

const { CLIENTE_DE_LA_APLICACION, verifyIdToken } = vi.hoisted(() => {
  const cliente = "cliente-de-la-aplicacion.apps.googleusercontent.com";
  /** Tokens de Google de prueba: el cliente OAuth para el que se emitieron y si el correo está verificado. */
  const tokens: Record<string, DatosDelToken> = {
    "token-de-ana": { aud: cliente, email: "ana.perez@empresa.com", email_verified: true, name: "Ana" },
    "token-de-otro-cliente": { aud: "otro-cliente.apps.googleusercontent.com", email: "ana.perez@empresa.com", email_verified: true },
    "token-sin-verificar": { aud: cliente, email: "ana.perez@empresa.com", email_verified: false },
  };
  // Como la biblioteca real: falla con un token desconocido o emitido para otro cliente OAuth.
  const verificar = ({ idToken, audience }: { idToken: string; audience: string }) => {
    const datos = tokens[idToken];
    if (!datos) return Promise.reject(new Error("Wrong number of segments in token"));
    if (datos.aud !== audience) return Promise.reject(new Error("Wrong recipient, payload audience != requiredAudience"));
    return Promise.resolve({ getPayload: () => datos });
  };
  return { CLIENTE_DE_LA_APLICACION: cliente, verifyIdToken: verificar };
});

// Google, simulado con los tokens de prueba.
vi.mock("google-auth-library", () => ({
  OAuth2Client: class {
    verifyIdToken = verifyIdToken;
  },
}));

const ANA: Persona = { email: "ana.perez@empresa.com", nombre: "Ana" };
const IT_MAYUSCULAS: Persona = { email: "IT@Empresa.com", nombre: "IT" };
const INVENTARIO: Persona = { email: "inventario@empresa.com", nombre: "Inventario" };

let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

/** Fija el reloj del test en el instante indicado; solo la fecha, para que el servidor siga con sus temporizadores. */
function relojEn(instante: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(instante));
}

/** El servidor de la aplicación con la verificación de Google y solo este contexto. */
async function aplicacion(almacen: Almacen): Promise<FastifyInstance> {
  app = await crearServidor({
    googleClientId: CLIENTE_DE_LA_APLICACION,
    verificarToken: verificadorGoogle(CLIENTE_DE_LA_APLICACION),
    almacen,
    contextos: [rutas],
  });
  return app;
}

/** Un servidor con solo este contexto; la persona de la sesión la fija el test, como haría el inicio de sesión. */
async function servidor(almacen: Almacen, persona: Persona | null): Promise<FastifyInstance> {
  const instancia = Fastify();
  instancia.decorateRequest("persona", null);
  instancia.addHook("onRequest", (request, _reply, hecho) => {
    request.persona = persona;
    hecho();
  });
  await instancia.register(rutas, { almacen });
  app = instancia;
  return instancia;
}

function verEquipos(instancia: FastifyInstance, token?: string) {
  return instancia.inject({ method: "GET", url: "/api/equipos", headers: token ? { authorization: `Bearer ${token}` } : {} });
}

/** Un almacén con el «Portátil 07» dado de alta, como lo guarda el contexto equipos. */
async function conPortatil(): Promise<Almacen> {
  const almacen = almacenEnMemoria();
  await almacen.guardar("equipos_equipos", "pc-07", { id: "pc-07", nombre: "Portátil 07" });
  return almacen;
}

describe("entrar con la cuenta de Google de la empresa (HU-ACC-01)", () => {
  it("ana.perez@empresa.com con un token válido y el correo verificado recibe 200 con la lista de equipos", async () => {
    const respuesta = await verEquipos(await aplicacion(await conPortatil()), "token-de-ana");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id: "pc-07", nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("sin token de identidad recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await verEquipos(await aplicacion(await conPortatil()));
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token de Google emitido para otro cliente OAuth recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await verEquipos(await aplicacion(await conPortatil()), "token-de-otro-cliente");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token válido de ana.perez@empresa.com con el correo sin verificar recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await verEquipos(await aplicacion(await conPortatil()), "token-sin-verificar");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token que no es de Google recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await verEquipos(await aplicacion(await conPortatil()), "token-inventado");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("la ruta responde 401 si llega sin persona en la sesión", async () => {
    const respuesta = await verEquipos(await servidor(await conPortatil(), null));
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("lista de equipos con su estado", () => {
  it("sin equipos da una lista vacía", async () => {
    const respuesta = await verEquipos(await servidor(almacenEnMemoria(), ANA));
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("da la persona y la devolución del préstamo activo y nada de los devueltos", async () => {
    const almacen = await conPortatil();
    await almacen.guardar("equipos_equipos", "mon-03", { id: "mon-03", nombre: "Monitor 03" });
    await almacen.guardar("equipos_equipos", "pro-02", { id: "pro-02", nombre: "Proyector 02" });
    await almacen.guardar("prestamos_prestamos", "p1", {
      id: "p1", equipoId: "mon-03", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "reservado", creado: "2020-11-01T10:00:00.000Z",
    });
    await almacen.guardar("prestamos_prestamos", "p2", {
      id: "p2", equipoId: "pro-02", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "prestado", creado: "2020-11-02T10:00:00.000Z",
    });
    await almacen.guardar("prestamos_prestamos", "p0", {
      id: "p0", equipoId: "pc-07", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20", estado: "devuelto", creado: "2020-10-01T10:00:00.000Z",
    });
    await almacen.guardar("prestamos_ocupaciones", "mon-03", { prestamoId: "p1" });
    await almacen.guardar("prestamos_ocupaciones", "pro-02", { prestamoId: "p2" });
    expect(await listarEquipos(almacen)).toEqual([
      { id: "mon-03", nombre: "Monitor 03", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
      { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
      { id: "pro-02", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });
});

function verVencidos(instancia: FastifyInstance) {
  return instancia.inject({ method: "GET", url: "/api/prestamos/vencidos" });
}

/** Un almacén con préstamos en cada estado: solo el del «Proyector 02» está prestado y vencido. */
async function conPrestamos(): Promise<Almacen> {
  const almacen = await conPortatil();
  await almacen.guardar("equipos_equipos", "mon-03", { id: "mon-03", nombre: "Monitor 03" });
  await almacen.guardar("equipos_equipos", "pro-02", { id: "pro-02", nombre: "Proyector 02" });
  await almacen.guardar("equipos_equipos", "tab-01", { id: "tab-01", nombre: "Tableta 01" });
  const prestamos = [
    { id: "p1", equipoId: "pro-02", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20", estado: "prestado" },
    { id: "p2", equipoId: "pc-07", persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado" },
    { id: "p3", equipoId: "mon-03", persona: "ana.perez@empresa.com", devolucion: "2020-11-20", estado: "reservado" },
    { id: "p4", equipoId: "tab-01", persona: "ana.perez@empresa.com", devolucion: "2020-10-01", estado: "devuelto" },
  ];
  for (const prestamo of prestamos) {
    await almacen.guardar("prestamos_prestamos", prestamo.id, { ...prestamo, creado: "2020-10-01T10:00:00.000Z" });
    if (prestamo.estado !== "devuelto") await almacen.guardar("prestamos_ocupaciones", prestamo.equipoId, { prestamoId: prestamo.id });
  }
  return almacen;
}

describe("operaciones «Solo IT» (HU-ACC-02)", () => {
  it("lee CORREOS_IT separada por comas, sin espacios y sin distinguir mayúsculas", () => {
    const lista = correosDeIT(" it@empresa.com , Inventario@Empresa.com,,");
    expect([...lista]).toEqual(["it@empresa.com", "inventario@empresa.com"]);
    expect(esDeIT("IT@Empresa.com", lista)).toBe(true);
    expect(esDeIT("ana.perez@empresa.com", lista)).toBe(false);
    expect(esDeIT("it@empresa.com", correosDeIT(undefined))).toBe(false);
  });

  it("sinPermisoDeIT: 401 sin sesión, 403 fuera de la lista y nada para IT", () => {
    expect(sinPermisoDeIT(null, "it@empresa.com")).toEqual({ status: 401, error: "Inicia sesión con Google." });
    expect(sinPermisoDeIT(ANA, "it@empresa.com")).toEqual({ status: 403, error: "Solo IT puede hacer esto." });
    expect(sinPermisoDeIT(IT_MAYUSCULAS, "it@empresa.com,inventario@empresa.com")).toBeNull();
  });

  it("ana.perez@empresa.com pide GET /api/prestamos/vencidos con CORREOS_IT «it@empresa.com» y recibe 403", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await verVencidos(await servidor(await conPrestamos(), ANA));
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("IT@Empresa.com con CORREOS_IT «it@empresa.com,inventario@empresa.com» recibe 200 con los vencidos", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
    const respuesta = await verVencidos(await servidor(await conPrestamos(), IT_MAYUSCULAS));
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id: "pro-02", nombre: "Proyector 02", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" }]);
  });

  it("cualquier cuenta de la lista es de IT", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
    expect((await verVencidos(await servidor(almacenEnMemoria(), INVENTARIO))).statusCode).toBe(200);
  });

  it("sin CORREOS_IT responde 403 a todos", async () => {
    vi.stubEnv("CORREOS_IT", "");
    const respuesta = await verVencidos(await servidor(almacenEnMemoria(), IT_MAYUSCULAS));
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin sesión responde 401", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await verVencidos(await servidor(almacenEnMemoria(), null));
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("ver los equipos sigue siendo de todos", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    expect((await verEquipos(await servidor(await conPortatil(), ANA))).statusCode).toBe(200);
  });
});

describe("préstamos vencidos", () => {
  it("solo los prestados con devolución anterior a hoy, del más antiguo al más reciente", async () => {
    const almacen = await conPrestamos();
    await almacen.guardar("prestamos_prestamos", "p5", {
      id: "p5", equipoId: "pc-07", persona: "ana.perez@empresa.com", devolucion: "2020-11-19", estado: "prestado", creado: "2020-10-01T10:00:00.000Z",
    });
    expect(await listarVencidos(almacen, "2020-11-20")).toEqual([
      { id: "pc-07", nombre: "Portátil 07", persona: "ana.perez@empresa.com", devolucion: "2020-11-19" },
    ]);
    expect((await listarVencidos(almacen, "2020-11-21")).map((v) => v.devolucion)).toEqual(["2020-11-19", "2020-11-20"]);
  });

  it("hoy es el día en Madrid", () => {
    expect(hoyEnMadrid(new Date("2020-11-19T23:30:00Z"))).toBe("2020-11-20");
    expect(hoyEnMadrid(new Date("2020-07-19T21:30:00Z"))).toBe("2020-07-19");
  });
});

/** Un almacén con el «Monitor 03», el «Portátil 07» y el «Proyector 02» prestados hasta las fechas indicadas. */
async function conPrestadosHasta(devoluciones: { monitor: string; portatil: string; proyector: string }): Promise<Almacen> {
  const almacen = almacenEnMemoria();
  const prestados = [
    { equipoId: "mon-03", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: devoluciones.monitor },
    { equipoId: "pc-07", nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: devoluciones.portatil },
    { equipoId: "pro-02", nombre: "Proyector 02", persona: "ana.perez@empresa.com", devolucion: devoluciones.proyector },
  ];
  for (const { equipoId, nombre, persona, devolucion } of prestados) {
    await almacen.guardar("equipos_equipos", equipoId, { id: equipoId, nombre });
    const id = `p-${equipoId}`;
    await almacen.guardar("prestamos_prestamos", id, { id, equipoId, persona, devolucion, estado: "prestado", creado: "2020-10-01T10:00:00.000Z" });
    await almacen.guardar("prestamos_ocupaciones", equipoId, { prestamoId: id });
  }
  return almacen;
}

describe("ver los préstamos vencidos (HU-SEG-01)", () => {
  it("en Madrid es 2026-12-11: IT recibe 200 con el «Portátil 07» (2026-11-20) primero y el «Monitor 03» (2026-12-01) después", async () => {
    relojEn("2026-12-11T10:00:00Z");
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conPrestadosHasta({ monitor: "2026-12-01", portatil: "2026-11-20", proyector: "2099-11-20" });
    const respuesta = await verVencidos(await servidor(almacen, IT_MAYUSCULAS));
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: "pc-07", nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2026-11-20" },
      { id: "mon-03", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2026-12-01" },
    ]);
  });

  it("en Madrid es 2026-12-11: el «Proyector 02» prestado hasta el 2026-12-11 no aparece en la lista", async () => {
    // 23:30 en UTC del 10 es ya el 11 en Madrid.
    relojEn("2026-12-10T23:30:00Z");
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conPrestadosHasta({ monitor: "2026-12-01", portatil: "2026-11-20", proyector: "2026-12-11" });
    const respuesta = await verVencidos(await servidor(almacen, IT_MAYUSCULAS));
    expect(respuesta.statusCode).toBe(200);
    const nombres = respuesta.json<{ nombre: string }[]>().map((vencido) => vencido.nombre);
    expect(nombres).toEqual(["Portátil 07", "Monitor 03"]);
    expect(nombres).not.toContain("Proyector 02");
  });
});

function pedir(instancia: FastifyInstance, id: string, cuerpo?: object) {
  return instancia.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, ...(cuerpo ? { payload: cuerpo } : {}) });
}

const LUIS: Persona = { email: "luis.gomez@empresa.com", nombre: "Luis" };

describe("pedir un equipo disponible (HU-PRE-01)", () => {
  it("ana.perez@empresa.com pide el «Portátil 07» disponible con devolucion 2099-11-20 y recibe 201 reservado a su nombre", async () => {
    const almacen = await conPortatil();
    const respuesta = await pedir(await servidor(almacen, ANA), "pc-07", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({
      id: "pc-07", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20",
    });
    expect(await listarEquipos(almacen)).toEqual([
      { id: "pc-07", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("el «Portátil 07» reservado a luis.gomez@empresa.com: ana.perez@empresa.com recibe 409 «El equipo no está disponible»", async () => {
    const almacen = await conPortatil();
    await almacen.guardar("prestamos_prestamos", "p1", {
      id: "p1", equipoId: "pc-07", persona: LUIS.email, devolucion: "2099-11-20", estado: "reservado", creado: "2020-11-01T10:00:00.000Z",
    });
    await almacen.guardar("prestamos_ocupaciones", "pc-07", { prestamoId: "p1" });
    const respuesta = await pedir(await servidor(almacen, ANA), "pc-07", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect((await listarEquipos(almacen))[0]?.persona).toBe("luis.gomez@empresa.com");
  });

  it("un equipo prestado tampoco se puede pedir", async () => {
    const almacen = await conPrestamos();
    const respuesta = await pedir(await servidor(almacen, ANA), "pro-02", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("un equipo con su último préstamo devuelto vuelve a poder pedirse", async () => {
    const almacen = await conPortatil();
    await almacen.guardar("prestamos_prestamos", "p0", {
      id: "p0", equipoId: "pc-07", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20", estado: "devuelto", creado: "2020-10-01T10:00:00.000Z",
    });
    await almacen.guardar("prestamos_ocupaciones", "pc-07", { prestamoId: "p0" });
    expect((await pedir(await servidor(almacen, ANA), "pc-07", { devolucion: "2099-11-20" })).statusCode).toBe(201);
  });

  it("POST /api/equipos/no-existe/solicitud recibe 404 «No existe el equipo»", async () => {
    const respuesta = await pedir(await servidor(await conPortatil(), ANA), "no-existe", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("dos solicitudes a la vez del «Portátil 07»: una recibe 201 y la otra 409 «El equipo no está disponible»", async () => {
    const almacen = await conPortatil();
    const instancia = await servidor(almacen, ANA);
    const respuestas = await Promise.all([
      pedir(instancia, "pc-07", { devolucion: "2099-11-20" }),
      pedir(instancia, "pc-07", { devolucion: "2099-11-21" }),
    ]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    const rechazada = respuestas.find((r) => r.statusCode === 409);
    expect(rechazada?.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.listar("prestamos_prestamos")).toHaveLength(1);
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await pedir(await servidor(await conPortatil(), null), "pc-07", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("sin fecha de devolución responde 400 «Falta la fecha de devolución» y no reserva nada", async () => {
    const almacen = await conPortatil();
    const respuesta = await pedir(await servidor(almacen, ANA), "pc-07", {});
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
    expect(await almacen.listar("prestamos_prestamos")).toEqual([]);
  });

  it("con una fecha que no existe responde 400 «La fecha de devolución no es válida»", async () => {
    const respuesta = await pedir(await servidor(await conPortatil(), ANA), "pc-07", { devolucion: "2099-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("una fecha es válida solo si es un día que existe escrito AAAA-MM-DD", () => {
    expect(esFechaValida("2099-11-20")).toBe(true);
    expect(esFechaValida("2096-02-29")).toBe(true);
    expect(esFechaValida("2099-02-29")).toBe(false);
    expect(esFechaValida("2099-13-01")).toBe(false);
    expect(esFechaValida("20/11/2099")).toBe(false);
  });
});

describe("validar la fecha de devolución al pedir un equipo (HU-PRE-05)", () => {
  // 2020-11-19T23:30:00Z ya es 2020-11-20 en Madrid.
  const HOY_EN_MADRID = "2020-11-19T23:30:00Z";

  it("con devolucion igual a hoy en Madrid recibe 201 reservado con esa devolucion", async () => {
    relojEn(HOY_EN_MADRID);
    const almacen = await conPortatil();
    const respuesta = await pedir(await servidor(almacen, ANA), "pc-07", { devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({
      id: "pc-07", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2020-11-20",
    });
  });

  it("con devolucion anterior a hoy en Madrid recibe 400 «La fecha de devolución ya ha pasado» y no reserva nada", async () => {
    relojEn(HOY_EN_MADRID);
    const almacen = await conPortatil();
    const respuesta = await pedir(await servidor(almacen, ANA), "pc-07", { devolucion: "2020-11-19" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
    expect(await almacen.listar("prestamos_prestamos")).toEqual([]);
    expect(await listarEquipos(almacen)).toEqual([{ id: "pc-07", nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("con devolucion 2026-02-30 recibe 400 «La fecha de devolución no es válida»", async () => {
    relojEn(HOY_EN_MADRID);
    const almacen = await conPortatil();
    const respuesta = await pedir(await servidor(almacen, ANA), "pc-07", { devolucion: "2026-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    expect(await almacen.listar("prestamos_prestamos")).toEqual([]);
  });

  it("sin devolucion recibe 400 «Falta la fecha de devolución»", async () => {
    const almacen = await conPortatil();
    const respuesta = await pedir(await servidor(almacen, ANA), "pc-07");
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
    expect(await almacen.listar("prestamos_prestamos")).toEqual([]);
  });

  it("devolucionDe: falta, no es válida, ya ha pasado o vale, por ese orden", () => {
    const motivo = (cuerpo: unknown, hoy: string) => {
      try {
        return devolucionDe(cuerpo, hoy);
      } catch (error: unknown) {
        return error instanceof Error ? error.message : String(error);
      }
    };
    expect(motivo({ devolucion: "" }, "2020-11-20")).toBe("Falta la fecha de devolución");
    expect(motivo(null, "2020-11-20")).toBe("Falta la fecha de devolución");
    expect(motivo({ devolucion: 20201120 }, "2020-11-20")).toBe("La fecha de devolución no es válida");
    expect(motivo({ devolucion: "2020-02-30" }, "2020-11-20")).toBe("La fecha de devolución no es válida");
    expect(motivo({ devolucion: "2020-11-19" }, "2020-11-20")).toBe("La fecha de devolución ya ha pasado");
    expect(motivo({ devolucion: "2020-11-20" }, "2020-11-20")).toBe("2020-11-20");
    expect(motivo({ devolucion: "2099-11-20" }, "2020-11-20")).toBe("2099-11-20");
  });

  it("el préstamo de mostrador sigue aceptando una devolución anterior a hoy", async () => {
    relojEn(HOY_EN_MADRID);
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await prestar(await servidor(await conMonitor(), IT_MAYUSCULAS), "mon-03", { persona: ANA.email, devolucion: "2020-11-19" });
    expect(respuesta.statusCode).toBe(201);
  });
});

function entregar(instancia: FastifyInstance, id: string) {
  return instancia.inject({ method: "POST", url: `/api/equipos/${id}/entrega` });
}

/** Un almacén con el «Portátil 07» reservado a ana.perez@empresa.com hasta el 2099-11-20. */
async function conPortatilReservado(): Promise<Almacen> {
  const almacen = await conPortatil();
  await almacen.guardar("prestamos_prestamos", "p1", {
    id: "p1", equipoId: "pc-07", persona: ANA.email, devolucion: "2099-11-20", estado: "reservado", creado: "2020-11-01T10:00:00.000Z",
  });
  await almacen.guardar("prestamos_ocupaciones", "pc-07", { prestamoId: "p1" });
  return almacen;
}

describe("entregar un equipo reservado (HU-PRE-02)", () => {
  it("el «Portátil 07» reservado a ana.perez@empresa.com hasta el 2099-11-20: IT recibe 200 prestado con la misma persona y devolución", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conPortatilReservado();
    const respuesta = await entregar(await servidor(almacen, IT_MAYUSCULAS), "pc-07");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({
      id: "pc-07", nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20",
    });
    expect(await listarEquipos(almacen)).toEqual([
      { id: "pc-07", nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
    expect(await almacen.listar("prestamos_prestamos")).toHaveLength(1);
  });

  it("el «Portátil 07» disponible: IT recibe 409 «El equipo no está reservado»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conPortatil();
    const respuesta = await entregar(await servidor(almacen, IT_MAYUSCULAS), "pc-07");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    expect(await listarEquipos(almacen)).toEqual([{ id: "pc-07", nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("un equipo ya prestado o con su último préstamo devuelto tampoco está reservado: 409", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conPrestamos();
    await almacen.guardar("prestamos_ocupaciones", "tab-01", { prestamoId: "p4" });
    const instancia = await servidor(almacen, IT_MAYUSCULAS);
    for (const id of ["pro-02", "tab-01"]) {
      const respuesta = await entregar(instancia, id);
      expect(respuesta.statusCode).toBe(409);
      expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    }
  });

  it("entregar dos veces el mismo equipo: la segunda recibe 409 «El equipo no está reservado»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const instancia = await servidor(await conPortatilReservado(), IT_MAYUSCULAS);
    expect((await entregar(instancia, "pc-07")).statusCode).toBe(200);
    const segunda = await entregar(instancia, "pc-07");
    expect(segunda.statusCode).toBe(409);
    expect(segunda.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("POST /api/equipos/no-existe/entrega recibe 404 «No existe el equipo»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await entregar(await servidor(await conPortatil(), IT_MAYUSCULAS), "no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("ana.perez@empresa.com, que no es de IT, recibe 403 «Solo IT puede hacer esto.» y el equipo sigue reservado", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conPortatilReservado();
    const respuesta = await entregar(await servidor(almacen, ANA), "pc-07");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await listarEquipos(almacen))[0]?.estado).toBe("reservado");
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await entregar(await servidor(await conPortatilReservado(), null), "pc-07");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

function prestar(instancia: FastifyInstance, id: string, cuerpo?: object) {
  return instancia.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, ...(cuerpo ? { payload: cuerpo } : {}) });
}

/** Un almacén con el «Monitor 03» dado de alta y disponible. */
async function conMonitor(): Promise<Almacen> {
  const almacen = almacenEnMemoria();
  await almacen.guardar("equipos_equipos", "mon-03", { id: "mon-03", nombre: "Monitor 03" });
  return almacen;
}

describe("prestar un equipo en el mostrador (HU-PRE-03)", () => {
  it("el «Monitor 03» disponible: IT lo presta a ana.perez@empresa.com hasta el 2099-11-20 y recibe 201 prestado", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conMonitor();
    const respuesta = await prestar(await servidor(almacen, IT_MAYUSCULAS), "mon-03", { persona: ANA.email, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({
      id: "mon-03", nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20",
    });
    expect(await listarEquipos(almacen)).toEqual([
      { id: "mon-03", nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("con una devolución anterior a hoy recibe 201 y el préstamo aparece en GET /api/prestamos/vencidos", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const instancia = await servidor(await conMonitor(), IT_MAYUSCULAS);
    const respuesta = await prestar(instancia, "mon-03", { persona: ANA.email, devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(201);
    const vencidos = await verVencidos(instancia);
    expect(vencidos.statusCode).toBe(200);
    expect(vencidos.json()).toEqual([{ id: "mon-03", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" }]);
  });

  it("sin persona responde 400 «Faltan la persona o la fecha de devolución» y no presta nada", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conMonitor();
    const respuesta = await prestar(await servidor(almacen, IT_MAYUSCULAS), "mon-03", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    expect(await almacen.listar("prestamos_prestamos")).toEqual([]);
  });

  it("sin devolución responde 400 «Faltan la persona o la fecha de devolución»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await prestar(await servidor(await conMonitor(), IT_MAYUSCULAS), "mon-03", { persona: ANA.email });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
  });

  it("sin cuerpo o con la persona en blanco también faltan la persona o la fecha", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const instancia = await servidor(await conMonitor(), IT_MAYUSCULAS);
    for (const respuesta of [await prestar(instancia, "mon-03"), await prestar(instancia, "mon-03", { persona: "  ", devolucion: "2099-11-20" })]) {
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    }
  });

  it("con devolución 2026-02-30 responde 400 «La fecha de devolución no es válida»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conMonitor();
    const respuesta = await prestar(await servidor(almacen, IT_MAYUSCULAS), "mon-03", { persona: ANA.email, devolucion: "2026-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    expect(await almacen.listar("prestamos_prestamos")).toEqual([]);
  });

  it("POST /api/equipos/no-existe/prestamo recibe 404 «No existe el equipo»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await prestar(await servidor(await conMonitor(), IT_MAYUSCULAS), "no-existe", { persona: ANA.email, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("el «Monitor 03» reservado a luis.gomez@empresa.com: recibe 409 «El equipo no está disponible» y sigue reservado", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conMonitor();
    await almacen.guardar("prestamos_prestamos", "p1", {
      id: "p1", equipoId: "mon-03", persona: LUIS.email, devolucion: "2099-11-20", estado: "reservado", creado: "2020-11-01T10:00:00.000Z",
    });
    await almacen.guardar("prestamos_ocupaciones", "mon-03", { prestamoId: "p1" });
    const respuesta = await prestar(await servidor(almacen, IT_MAYUSCULAS), "mon-03", { persona: ANA.email, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await listarEquipos(almacen)).toEqual([
      { id: "mon-03", nombre: "Monitor 03", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("una solicitud de ana.perez@empresa.com y un préstamo de mostrador a luis.gomez@empresa.com a la vez: uno 201 y otro 409", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conMonitor();
    // Dos servidores sobre el mismo almacén: uno con la sesión de Ana y otro con la de IT.
    const deAna = await servidor(almacen, ANA);
    const deIT = await servidor(almacen, IT_MAYUSCULAS);
    const [solicitud, prestamo] = await Promise.all([
      pedir(deAna, "mon-03", { devolucion: "2099-11-20" }),
      prestar(deIT, "mon-03", { persona: LUIS.email, devolucion: "2099-11-20" }),
    ]);
    await deAna.close();
    expect([solicitud.statusCode, prestamo.statusCode].sort((a, b) => a - b)).toEqual([201, 409]);
    const rechazada = solicitud.statusCode === 409 ? solicitud : prestamo;
    expect(rechazada.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.listar("prestamos_prestamos")).toHaveLength(1);
  });

  it("dos préstamos de mostrador a la vez del mismo equipo: uno 201 y otro 409", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conMonitor();
    const instancia = await servidor(almacen, IT_MAYUSCULAS);
    const respuestas = await Promise.all([
      prestar(instancia, "mon-03", { persona: ANA.email, devolucion: "2099-11-20" }),
      prestar(instancia, "mon-03", { persona: LUIS.email, devolucion: "2099-11-20" }),
    ]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(await almacen.listar("prestamos_prestamos")).toHaveLength(1);
  });

  it("ana.perez@empresa.com, que no es de IT, recibe 403 «Solo IT puede hacer esto.» y el equipo sigue disponible", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conMonitor();
    const respuesta = await prestar(await servidor(almacen, ANA), "mon-03", { persona: ANA.email, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await listarEquipos(almacen))[0]?.estado).toBe("disponible");
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await prestar(await servidor(await conMonitor(), null), "mon-03", { persona: ANA.email, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

function devolver(instancia: FastifyInstance, id: string) {
  return instancia.inject({ method: "POST", url: `/api/equipos/${id}/devolucion` });
}

/** Un almacén con el «Monitor 03» con un préstamo activo de ana.perez@empresa.com en el estado indicado. */
async function conMonitorDeAna(estado: "reservado" | "prestado", devolucion = "2099-11-20"): Promise<Almacen> {
  const almacen = await conMonitor();
  await almacen.guardar("prestamos_prestamos", "p1", {
    id: "p1", equipoId: "mon-03", persona: ANA.email, devolucion, estado, creado: "2020-11-01T10:00:00.000Z",
  });
  await almacen.guardar("prestamos_ocupaciones", "mon-03", { prestamoId: "p1" });
  return almacen;
}

describe("apuntar la devolución de un equipo (HU-PRE-04)", () => {
  it("el «Monitor 03» prestado a ana.perez@empresa.com: IT recibe 200 disponible, sin persona ni devolucion", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conMonitorDeAna("prestado");
    const respuesta = await devolver(await servidor(almacen, IT_MAYUSCULAS), "mon-03");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id: "mon-03", nombre: "Monitor 03", estado: "disponible" });
    expect(await listarEquipos(almacen)).toEqual([{ id: "mon-03", nombre: "Monitor 03", estado: "disponible" }]);
    // El préstamo se queda, devuelto, para el historial del equipo.
    expect(await almacen.listar("prestamos_prestamos")).toEqual([expect.objectContaining({ id: "p1", persona: ANA.email, estado: "devuelto" })]);
  });

  it("el «Monitor 03» reservado a ana.perez@empresa.com: IT recibe 409 «El equipo no está prestado» y sigue reservado", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conMonitorDeAna("reservado");
    const respuesta = await devolver(await servidor(almacen, IT_MAYUSCULAS), "mon-03");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
    expect(await listarEquipos(almacen)).toEqual([
      { id: "mon-03", nombre: "Monitor 03", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("un equipo disponible tampoco está prestado: 409 «El equipo no está prestado»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await devolver(await servidor(await conMonitor(), IT_MAYUSCULAS), "mon-03");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("devolver dos veces el mismo equipo: la segunda recibe 409 y el equipo se puede volver a prestar", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conMonitorDeAna("prestado");
    const instancia = await servidor(almacen, IT_MAYUSCULAS);
    expect((await devolver(instancia, "mon-03")).statusCode).toBe(200);
    const segunda = await devolver(instancia, "mon-03");
    expect(segunda.statusCode).toBe(409);
    expect(segunda.json()).toEqual({ error: "El equipo no está prestado" });
    expect((await prestar(instancia, "mon-03", { persona: LUIS.email, devolucion: "2099-11-20" })).statusCode).toBe(201);
  });

  it("un préstamo vencido devuelto deja de aparecer en los vencidos", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const instancia = await servidor(await conMonitorDeAna("prestado", "2020-11-20"), IT_MAYUSCULAS);
    expect((await verVencidos(instancia)).json()).toHaveLength(1);
    expect((await devolver(instancia, "mon-03")).statusCode).toBe(200);
    expect((await verVencidos(instancia)).json()).toEqual([]);
  });

  it("POST /api/equipos/no-existe/devolucion recibe 404 «No existe el equipo»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await devolver(await servidor(await conMonitor(), IT_MAYUSCULAS), "no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("ana.perez@empresa.com, que no es de IT, recibe 403 «Solo IT puede hacer esto.» y el equipo sigue prestado", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conMonitorDeAna("prestado");
    const respuesta = await devolver(await servidor(almacen, ANA), "mon-03");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await listarEquipos(almacen))[0]?.estado).toBe("prestado");
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await devolver(await servidor(await conMonitorDeAna("prestado"), null), "mon-03");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

function verHistorialDe(instancia: FastifyInstance, id: string) {
  return instancia.inject({ method: "GET", url: `/api/equipos/${id}/historial` });
}

/**
 * Un almacén con el «Portátil 07» prestado a luis.gomez@empresa.com y devuelto, y después reservado a
 * ana.perez@empresa.com hasta el 2099-11-20, y el «Monitor 03» prestado a ana.perez@empresa.com.
 */
async function conHistorialDelPortatil(): Promise<Almacen> {
  const almacen = await conPortatil();
  await almacen.guardar("equipos_equipos", "mon-03", { id: "mon-03", nombre: "Monitor 03" });
  relojEn("2020-11-01T10:00:00Z");
  await prestarEquipo(almacen, "pc-07", LUIS.email, "2020-11-20");
  await prestarEquipo(almacen, "mon-03", ANA.email, "2099-11-20");
  vi.setSystemTime(new Date("2020-11-20T10:00:00Z"));
  await devolverEquipo(almacen, "pc-07");
  vi.setSystemTime(new Date("2020-11-21T10:00:00Z"));
  await pedirEquipo(almacen, "pc-07", ANA.email, "2099-11-20");
  vi.useRealTimers();
  return almacen;
}

describe("consultar el historial de un equipo (HU-SEG-02)", () => {
  it("el «Portátil 07»: IT recibe 200 con la reserva de ana.perez@empresa.com primero y el préstamo devuelto de luis.gomez@empresa.com después", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await verHistorialDe(await servidor(await conHistorialDelPortatil(), IT_MAYUSCULAS), "pc-07");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
      { persona: "luis.gomez@empresa.com", devolucion: "2020-11-20", estado: "devuelto" },
    ]);
  });

  it("un equipo sin préstamos tiene el historial vacío", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await verHistorialDe(await servidor(await conPortatil(), IT_MAYUSCULAS), "pc-07");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("el préstamo activo va antes que el devuelto aunque se crearan en el mismo instante", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = await conPortatil();
    relojEn("2020-11-01T10:00:00Z");
    await prestarEquipo(almacen, "pc-07", LUIS.email, "2020-11-20");
    await devolverEquipo(almacen, "pc-07");
    await pedirEquipo(almacen, "pc-07", ANA.email, "2099-11-20");
    vi.useRealTimers();
    const respuesta = await verHistorialDe(await servidor(almacen, IT_MAYUSCULAS), "pc-07");
    expect(respuesta.json<{ estado: string }[]>().map((entrada) => entrada.estado)).toEqual(["reservado", "devuelto"]);
  });

  it("GET /api/equipos/no-existe/historial recibe 404 «No existe el equipo»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await verHistorialDe(await servidor(await conPortatil(), IT_MAYUSCULAS), "no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("ana.perez@empresa.com, que no es de IT, recibe 403 «Solo IT puede hacer esto.»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await verHistorialDe(await servidor(await conHistorialDelPortatil(), ANA), "pc-07");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await verHistorialDe(await servidor(await conPortatil(), null), "pc-07");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});
