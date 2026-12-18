// Inicio de sesión con Google en las rutas de prestamos (HU-ACC-01): se simula solo la comprobación de Google; el
// servidor, el verificador y los contextos son los de verdad.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { crearServidor } from "../../app/server.js";
import { verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { datosDelPrestamo, esCuentaDeIT, esFechaValida, ESTADOS, fechaDeDevolucion, hoyEnMadrid, listarVencidos, obtenerHistorial, PRESTAMOS } from "./prestamos.js";
import { listarEquiposConEstado, rutas } from "./index.js";

vi.mock("google-auth-library", () => ({
  // El token de prueba es «<cliente OAuth>|<correo>|<verificado>». Como Google, rechaza el de otro cliente OAuth.
  OAuth2Client: class {
    verifyIdToken({ idToken, audience }: { idToken: string; audience: string }) {
      const [cliente, email, verificado] = idToken.split("|");
      if (cliente !== audience) return Promise.reject(new Error("Wrong recipient, payload audience != requiredAudience"));
      return Promise.resolve({ getPayload: () => ({ email, email_verified: verificado === "si" }) });
    }
  },
  GoogleAuth: class {
    getProjectId() {
      return Promise.resolve("mi-proyecto");
    }
  },
}));

const CLIENTE = "cliente-de-la-aplicacion";
const ANA = "ana.lopez@empresa.com";
const IT = "it@empresa.com";
const SIN_SESION = { error: "Inicia sesión con Google." };

const token = (email: string, { cliente = CLIENTE, verificado = true } = {}) => `${cliente}|${email}|${verificado ? "si" : "no"}`;

let almacen: Almacen;
let app: FastifyInstance;

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
  almacen = almacenEnMemoria();
  app = await crearServidor({ googleClientId: CLIENTE, verificarToken: verificadorGoogle(CLIENTE), almacen, contextos: [rutasDeEquipos, rutas] });
});

afterEach(async () => {
  await app.close();
  vi.unstubAllEnvs();
});

const verEquipos = (autorizacion?: string) =>
  app.inject({ method: "GET", url: "/api/equipos", headers: autorizacion ? { authorization: autorizacion } : {} });

async function alta(nombre: string): Promise<string> {
  const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { authorization: `Bearer ${token(IT)}` }, payload: { nombre } });
  return respuesta.json<{ id: string }>().id;
}

describe("GET /api/equipos con el inicio de sesión de Google (HU-ACC-01)", () => {
  it("la empleada con un token válido y el correo verificado recibe 200 con la lista de equipos", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await verEquipos(`Bearer ${token(ANA)}`);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("sin equipos, recibe 200 con una lista vacía", async () => {
    const respuesta = await verEquipos(`Bearer ${token(ANA)}`);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("una petición sin token recibe 401", async () => {
    const respuesta = await verEquipos();
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
  });

  it("un token de Google emitido para otro cliente OAuth recibe 401", async () => {
    const respuesta = await verEquipos(`Bearer ${token(ANA, { cliente: "otro-cliente" })}`);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
  });

  it("un token de Google con el correo sin verificar recibe 401", async () => {
    const respuesta = await verEquipos(`Bearer ${token(ANA, { verificado: false })}`);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
  });

  it("una cabecera que no es «Bearer <token>» recibe 401", async () => {
    const respuesta = await verEquipos(token(ANA));
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
  });
});

describe("GET /api/equipos: ver los equipos y su estado (HU-INV-02)", () => {
  it("la empleada ve el «Portátil 07» disponible y el «Proyector 02» prestado a luis.gil@empresa.com con devolución 2099-11-20", async () => {
    const portatil = await alta("Portátil 07");
    const proyector = await alta("Proyector 02");
    await almacen.guardar(ESTADOS, proyector, { estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2099-11-20", prestamoId: "p1" });
    const respuesta = await verEquipos(`Bearer ${token(ANA)}`);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "disponible" },
      { id: proyector, nombre: "Proyector 02", estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("el «Portátil 07» disponible aparece sin persona ni fecha de devolución", async () => {
    await alta("Portátil 07");
    const [portatil] = (await verEquipos(`Bearer ${token(ANA)}`)).json<Record<string, unknown>[]>();
    expect(portatil).toMatchObject({ nombre: "Portátil 07", estado: "disponible" });
    expect(portatil).not.toHaveProperty("persona");
    expect(portatil).not.toHaveProperty("devolucion");
  });

  it("una petición sin token recibe 401 con «Inicia sesión con Google.»", async () => {
    const respuesta = await verEquipos();
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

const verVencidos = (autorizacion?: string) =>
  app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: autorizacion ? { authorization: autorizacion } : {} });

describe("GET /api/prestamos/vencidos, solo para IT (HU-ACC-02)", () => {
  it("con CORREOS_IT «it@empresa.com,inventario@empresa.com», ningún préstamo y un token de IT@Empresa.com, recibe 200 con una lista vacía", async () => {
    const respuesta = await verVencidos(`Bearer ${token("IT@Empresa.com")}`);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("la cuenta de servicio inventario@empresa.com, que está en CORREOS_IT, también recibe 200", async () => {
    const respuesta = await verVencidos(`Bearer ${token("inventario@empresa.com")}`);
    expect(respuesta.statusCode).toBe(200);
  });

  it("la empleada ana.lopez@empresa.com, que no está en CORREOS_IT, recibe 403", async () => {
    const respuesta = await verVencidos(`Bearer ${token(ANA)}`);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin CORREOS_IT nadie es de IT: recibe 403", async () => {
    vi.stubEnv("CORREOS_IT", "");
    const respuesta = await verVencidos(`Bearer ${token(IT)}`);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("lee CORREOS_IT de la configuración en cada petición", async () => {
    vi.stubEnv("CORREOS_IT", "ana.lopez@empresa.com");
    expect((await verVencidos(`Bearer ${token(ANA)}`)).statusCode).toBe(200);
    expect((await verVencidos(`Bearer ${token(IT)}`)).statusCode).toBe(403);
  });

  it("una petición sin token recibe 401", async () => {
    const respuesta = await verVencidos();
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
  });

  it("IT recibe los préstamos vencidos con su equipo, persona y devolución", async () => {
    const monitor = await alta("Monitor 03");
    await almacen.guardar(ESTADOS, monitor, { estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2020-11-20", prestamoId: "p1" });
    const respuesta = await verVencidos(`Bearer ${token(IT)}`);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id: monitor, nombre: "Monitor 03", persona: "luis.gil@empresa.com", devolucion: "2020-11-20" }]);
  });
});

const pedir = (id: string, cuerpo: unknown, email = ANA) =>
  app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: `Bearer ${token(email)}` }, payload: cuerpo as object });

describe("POST /api/equipos/{id}/solicitud: pedir un equipo disponible (HU-PRE-01)", () => {
  it("la empleada pide el «Portátil 07» disponible con devolución 2099-11-20: recibe 201 y queda reservado a su nombre", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await pedir(portatil, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    const reservado = { id: portatil, nombre: "Portátil 07", estado: "reservado", persona: ANA, devolucion: "2099-11-20" };
    expect(respuesta.json()).toEqual(reservado);
    expect((await verEquipos(`Bearer ${token(ANA)}`)).json()).toEqual([reservado]);
  });

  it("guarda el préstamo reservado para el historial, con el estado del equipo apuntando a él", async () => {
    const portatil = await alta("Portátil 07");
    await pedir(portatil, { devolucion: "2099-11-20" });
    const prestamos = await almacen.listar<Record<string, unknown>>(PRESTAMOS);
    expect(prestamos).toHaveLength(1);
    expect(prestamos[0]).toMatchObject({ equipoId: portatil, persona: ANA, devolucion: "2099-11-20", estado: "reservado" });
    expect(await almacen.obtener(ESTADOS, portatil)).toEqual({ estado: "reservado", persona: ANA, devolucion: "2099-11-20", prestamoId: prestamos[0]?.id });
  });

  it("el «Portátil 07» reservado a luis.gil@empresa.com: la empleada recibe 409 «El equipo no está disponible»", async () => {
    const portatil = await alta("Portátil 07");
    await pedir(portatil, { devolucion: "2099-11-20" }, "luis.gil@empresa.com");
    const respuesta = await pedir(portatil, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("un equipo prestado tampoco está disponible: 409", async () => {
    const portatil = await alta("Portátil 07");
    await almacen.guardar(ESTADOS, portatil, { estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2099-11-20", prestamoId: "p1" });
    const respuesta = await pedir(portatil, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("con una devolución anterior a hoy recibe 400 «La fecha de devolución ya ha pasado»", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await pedir(portatil, { devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
  });

  it("con la devolución 2026-02-30, que no existe, recibe 400 «La fecha de devolución no es válida»", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await pedir(portatil, { devolucion: "2026-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("con la devolución «20/11/2099» recibe 400 «La fecha de devolución no es válida»", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await pedir(portatil, { devolucion: "20/11/2099" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("sin fecha de devolución recibe 400 «Falta la fecha de devolución»", async () => {
    const portatil = await alta("Portátil 07");
    for (const cuerpo of [{}, { devolucion: "" }, { devolucion: null }]) {
      const respuesta = await pedir(portatil, cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
    }
    const sinCuerpo = await app.inject({ method: "POST", url: `/api/equipos/${portatil}/solicitud`, headers: { authorization: `Bearer ${token(ANA)}` } });
    expect(sinCuerpo.statusCode).toBe(400);
    expect(sinCuerpo.json()).toEqual({ error: "Falta la fecha de devolución" });
  });

  it("dos empleadas piden el «Portátil 07» a la vez: una recibe 201 y la otra 409 «El equipo no está disponible»", async () => {
    const portatil = await alta("Portátil 07");
    const respuestas = await Promise.all([pedir(portatil, { devolucion: "2099-11-20" }), pedir(portatil, { devolucion: "2099-11-20" }, "luis.gil@empresa.com")]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });

  it("un equipo con el id «no-existe» recibe 404 «No existe el equipo»", async () => {
    const respuesta = await pedir("no-existe", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un id que no puede ser el de un equipo recibe 404 sin llegar al almacén", async () => {
    const respuesta = await pedir(encodeURIComponent("a/b"), { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("la cuenta de servicio inventario@empresa.com, que está en CORREOS_IT, lo pide y queda reservado a su nombre", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await pedir(portatil, { devolucion: "2099-11-20" }, "inventario@empresa.com");
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toMatchObject({ estado: "reservado", persona: "inventario@empresa.com", devolucion: "2099-11-20" });
  });

  it("una petición sin token recibe 401", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${portatil}/solicitud`, payload: { devolucion: "2099-11-20" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
  });
});

const entregar = (id: string, email = IT) =>
  app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: { authorization: `Bearer ${token(email)}` } });

describe("POST /api/equipos/{id}/entrega: entregar un equipo reservado (HU-PRE-02)", () => {
  it("el «Portátil 07» reservado a ana.lopez@empresa.com con devolución 2099-11-20: IT lo entrega, recibe 200 y queda prestado a ella con la misma fecha", async () => {
    const portatil = await alta("Portátil 07");
    await pedir(portatil, { devolucion: "2099-11-20" });
    const respuesta = await entregar(portatil);
    expect(respuesta.statusCode).toBe(200);
    const prestado = { id: portatil, nombre: "Portátil 07", estado: "prestado", persona: ANA, devolucion: "2099-11-20" };
    expect(respuesta.json()).toEqual(prestado);
    expect((await verEquipos(`Bearer ${token(ANA)}`)).json()).toEqual([prestado]);
  });

  it("el préstamo del historial pasa también a prestado, y el estado sigue apuntando a él", async () => {
    const portatil = await alta("Portátil 07");
    await pedir(portatil, { devolucion: "2099-11-20" });
    await entregar(portatil);
    const prestamos = await almacen.listar<Record<string, unknown>>(PRESTAMOS);
    expect(prestamos).toHaveLength(1);
    expect(prestamos[0]).toMatchObject({ equipoId: portatil, persona: ANA, devolucion: "2099-11-20", estado: "prestado" });
    expect(await almacen.obtener(ESTADOS, portatil)).toEqual({ estado: "prestado", persona: ANA, devolucion: "2099-11-20", prestamoId: prestamos[0]?.id });
  });

  it("el «Portátil 07» disponible: recibe 409 «El equipo no está reservado»", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await entregar(portatil);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("un equipo ya prestado tampoco está reservado: 409, y sigue prestado", async () => {
    const portatil = await alta("Portátil 07");
    await pedir(portatil, { devolucion: "2099-11-20" });
    await entregar(portatil);
    const respuesta = await entregar(portatil);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    expect(await almacen.obtener(ESTADOS, portatil)).toMatchObject({ estado: "prestado" });
  });

  it("un equipo con el id «no-existe» recibe 404 «No existe el equipo»", async () => {
    const respuesta = await entregar("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un id que no puede ser el de un equipo recibe 404", async () => {
    const respuesta = await entregar(encodeURIComponent("a/b"));
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("la empleada ana.lopez@empresa.com, que no es de IT, recibe 403 y el equipo sigue reservado", async () => {
    const portatil = await alta("Portátil 07");
    await pedir(portatil, { devolucion: "2099-11-20" });
    const respuesta = await entregar(portatil, ANA);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener(ESTADOS, portatil)).toMatchObject({ estado: "reservado" });
  });

  it("una petición sin token recibe 401", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${portatil}/entrega` });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
  });
});

const LUIS = "luis.gil@empresa.com";

const prestar = (id: string, cuerpo: unknown, email = IT) =>
  app.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, headers: { authorization: `Bearer ${token(email)}` }, payload: cuerpo as object });

describe("POST /api/equipos/{id}/prestamo: prestar un equipo en el mostrador (HU-PRE-03)", () => {
  it("el «Monitor 03» disponible: IT lo presta a luis.gil@empresa.com con devolución 2099-11-20, recibe 201 y queda prestado a él", async () => {
    const monitor = await alta("Monitor 03");
    const respuesta = await prestar(monitor, { persona: LUIS, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    const prestado = { id: monitor, nombre: "Monitor 03", estado: "prestado", persona: LUIS, devolucion: "2099-11-20" };
    expect(respuesta.json()).toEqual(prestado);
    expect((await verEquipos(`Bearer ${token(ANA)}`)).json()).toEqual([prestado]);
  });

  it("guarda el préstamo prestado para el historial, con el estado del equipo apuntando a él", async () => {
    const monitor = await alta("Monitor 03");
    await prestar(monitor, { persona: LUIS, devolucion: "2099-11-20" });
    const prestamos = await almacen.listar<Record<string, unknown>>(PRESTAMOS);
    expect(prestamos).toHaveLength(1);
    expect(prestamos[0]).toMatchObject({ equipoId: monitor, persona: LUIS, devolucion: "2099-11-20", estado: "prestado" });
    expect(await almacen.obtener(ESTADOS, monitor)).toEqual({ estado: "prestado", persona: LUIS, devolucion: "2099-11-20", prestamoId: prestamos[0]?.id });
  });

  it("con una devolución anterior a hoy recibe 201 y el préstamo aparece entre los vencidos", async () => {
    const monitor = await alta("Monitor 03");
    const respuesta = await prestar(monitor, { persona: LUIS, devolucion: "2020-12-10" });
    expect(respuesta.statusCode).toBe(201);
    expect((await verVencidos(`Bearer ${token(IT)}`)).json()).toEqual([{ id: monitor, nombre: "Monitor 03", persona: LUIS, devolucion: "2020-12-10" }]);
  });

  it("sin indicar la persona recibe 400 «Faltan la persona o la fecha de devolución»", async () => {
    const monitor = await alta("Monitor 03");
    for (const cuerpo of [{ devolucion: "2099-11-20" }, { persona: "", devolucion: "2099-11-20" }, { persona: null, devolucion: "2099-11-20" }, { persona: 7, devolucion: "2099-11-20" }]) {
      const respuesta = await prestar(monitor, cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    }
    expect(await almacen.obtener(ESTADOS, monitor)).toBeUndefined();
  });

  it("sin fecha de devolución, o sin cuerpo, recibe 400 «Faltan la persona o la fecha de devolución»", async () => {
    const monitor = await alta("Monitor 03");
    for (const cuerpo of [{ persona: LUIS }, { persona: LUIS, devolucion: " " }]) {
      const respuesta = await prestar(monitor, cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    }
    const sinCuerpo = await app.inject({ method: "POST", url: `/api/equipos/${monitor}/prestamo`, headers: { authorization: `Bearer ${token(IT)}` } });
    expect(sinCuerpo.statusCode).toBe(400);
    expect(sinCuerpo.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
  });

  it("una solicitud de un empleado y un préstamo en el mostrador a la vez: una recibe 201 y la otra 409 «El equipo no está disponible»", async () => {
    const monitor = await alta("Monitor 03");
    const respuestas = await Promise.all([pedir(monitor, { devolucion: "2099-11-20" }), prestar(monitor, { persona: LUIS, devolucion: "2099-11-20" })]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });

  it("dos préstamos en el mostrador a la vez: uno recibe 201 y el otro 409", async () => {
    const monitor = await alta("Monitor 03");
    const respuestas = await Promise.all([prestar(monitor, { persona: LUIS, devolucion: "2099-11-20" }), prestar(monitor, { persona: ANA, devolucion: "2099-11-20" })]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });

  it("el «Monitor 03» reservado a ana.lopez@empresa.com: recibe 409 «El equipo no está disponible» y sigue reservado a ella", async () => {
    const monitor = await alta("Monitor 03");
    await pedir(monitor, { devolucion: "2099-11-20" });
    const respuesta = await prestar(monitor, { persona: LUIS, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.obtener(ESTADOS, monitor)).toMatchObject({ estado: "reservado", persona: ANA });
  });

  it("con la devolución 2026-02-30, que no existe, recibe 400 «La fecha de devolución no es válida»", async () => {
    const monitor = await alta("Monitor 03");
    for (const devolucion of ["2026-02-30", "20/11/2099", 20991120]) {
      const respuesta = await prestar(monitor, { persona: LUIS, devolucion });
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    }
  });

  it("un equipo con el id «no-existe» recibe 404 «No existe el equipo»", async () => {
    const respuesta = await prestar("no-existe", { persona: LUIS, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un id que no puede ser el de un equipo recibe 404", async () => {
    const respuesta = await prestar(encodeURIComponent("a/b"), { persona: LUIS, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("la empleada ana.lopez@empresa.com, que no es de IT, recibe 403 y el equipo sigue disponible", async () => {
    const monitor = await alta("Monitor 03");
    const respuesta = await prestar(monitor, { persona: LUIS, devolucion: "2099-11-20" }, ANA);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener(ESTADOS, monitor)).toBeUndefined();
  });

  it("una petición sin token recibe 401", async () => {
    const monitor = await alta("Monitor 03");
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${monitor}/prestamo`, payload: { persona: LUIS, devolucion: "2099-11-20" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
  });
});

const devolver = (id: string, email = IT) =>
  app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: { authorization: `Bearer ${token(email)}` } });

describe("POST /api/equipos/{id}/devolucion: apuntar la devolución de un equipo (HU-PRE-04)", () => {
  it("el «Monitor 03» prestado a luis.gil@empresa.com: IT apunta su devolución, recibe 200 y queda disponible sin persona ni fecha de devolución", async () => {
    const monitor = await alta("Monitor 03");
    await prestar(monitor, { persona: LUIS, devolucion: "2099-11-20" });
    const respuesta = await devolver(monitor);
    expect(respuesta.statusCode).toBe(200);
    const disponible = { id: monitor, nombre: "Monitor 03", estado: "disponible" };
    expect(respuesta.json()).toEqual(disponible);
    expect((await verEquipos(`Bearer ${token(ANA)}`)).json()).toEqual([disponible]);
  });

  it("el préstamo del historial queda devuelto y el equipo se puede volver a pedir", async () => {
    const monitor = await alta("Monitor 03");
    await prestar(monitor, { persona: LUIS, devolucion: "2099-11-20" });
    await devolver(monitor);
    const prestamos = await almacen.listar<Record<string, unknown>>(PRESTAMOS);
    expect(prestamos).toHaveLength(1);
    expect(prestamos[0]).toMatchObject({ equipoId: monitor, persona: LUIS, devolucion: "2099-11-20", estado: "devuelto" });
    expect(await almacen.obtener(ESTADOS, monitor)).toEqual({ estado: "disponible" });
    expect((await pedir(monitor, { devolucion: "2099-11-20" })).statusCode).toBe(201);
  });

  it("un préstamo vencido deja de estar entre los vencidos al devolverlo", async () => {
    const monitor = await alta("Monitor 03");
    await prestar(monitor, { persona: LUIS, devolucion: "2020-12-10" });
    await devolver(monitor);
    expect((await verVencidos(`Bearer ${token(IT)}`)).json()).toEqual([]);
  });

  it("el «Monitor 03» reservado a luis.gil@empresa.com: recibe 409 «El equipo no está prestado» y sigue reservado a él", async () => {
    const monitor = await alta("Monitor 03");
    await pedir(monitor, { devolucion: "2099-11-20" }, LUIS);
    const respuesta = await devolver(monitor);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
    expect(await almacen.obtener(ESTADOS, monitor)).toMatchObject({ estado: "reservado", persona: LUIS });
  });

  it("un equipo disponible tampoco está prestado: 409", async () => {
    const monitor = await alta("Monitor 03");
    const respuesta = await devolver(monitor);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("devolver dos veces el mismo equipo: la segunda recibe 409", async () => {
    const monitor = await alta("Monitor 03");
    await prestar(monitor, { persona: LUIS, devolucion: "2099-11-20" });
    expect((await devolver(monitor)).statusCode).toBe(200);
    const respuesta = await devolver(monitor);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("un equipo con el id «no-existe» recibe 404 «No existe el equipo»", async () => {
    const respuesta = await devolver("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un id que no puede ser el de un equipo recibe 404", async () => {
    const respuesta = await devolver(encodeURIComponent("a/b"));
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("la empleada ana.lopez@empresa.com, que no es de IT, recibe 403 y el equipo sigue prestado", async () => {
    const monitor = await alta("Monitor 03");
    await prestar(monitor, { persona: LUIS, devolucion: "2099-11-20" });
    const respuesta = await devolver(monitor, ANA);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener(ESTADOS, monitor)).toMatchObject({ estado: "prestado" });
  });

  it("una petición sin token recibe 401", async () => {
    const monitor = await alta("Monitor 03");
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${monitor}/devolucion` });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
  });
});

const verHistorial = (id: string, autorizacion?: string) =>
  app.inject({ method: "GET", url: `/api/equipos/${id}/historial`, headers: autorizacion ? { authorization: autorizacion } : {} });

describe("GET /api/equipos/{id}/historial: consultar el historial de un equipo (HU-CON-02)", () => {
  it("el «Portátil 07» prestado y devuelto por luis.gil@empresa.com y ahora reservado a ana.lopez@empresa.com: IT ve primero la reserva de ana y después el préstamo devuelto de luis", async () => {
    const portatil = await alta("Portátil 07");
    await prestar(portatil, { persona: LUIS, devolucion: "2099-11-10" });
    await devolver(portatil);
    await pedir(portatil, { devolucion: "2099-11-20" });
    const respuesta = await verHistorial(portatil, `Bearer ${token(IT)}`);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: ANA, devolucion: "2099-11-20", estado: "reservado" },
      { persona: LUIS, devolucion: "2099-11-10", estado: "devuelto" },
    ]);
  });

  it("solo da los préstamos de ese equipo", async () => {
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 03");
    await prestar(monitor, { persona: LUIS, devolucion: "2099-11-20" });
    await pedir(portatil, { devolucion: "2099-11-20" });
    expect((await verHistorial(portatil, `Bearer ${token(IT)}`)).json()).toEqual([{ persona: ANA, devolucion: "2099-11-20", estado: "reservado" }]);
  });

  it("un equipo que nunca se ha prestado tiene el historial vacío", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await verHistorial(portatil, `Bearer ${token(IT)}`);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("ningún equipo con el id «no-existe»: recibe 404 con «No existe el equipo»", async () => {
    const respuesta = await verHistorial("no-existe", `Bearer ${token(IT)}`);
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un id que no puede ser el de un equipo recibe 404", async () => {
    const respuesta = await verHistorial(encodeURIComponent("a/b"), `Bearer ${token(IT)}`);
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("la empleada ana.lopez@empresa.com, que no es de IT, recibe 403", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await verHistorial(portatil, `Bearer ${token(ANA)}`);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("una petición sin token recibe 401", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await verHistorial(portatil);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
  });
});

describe("obtenerHistorial", () => {
  it("ordena del más reciente al más antiguo y, si se crearon a la vez, pone antes el activo", async () => {
    const portatil = await alta("Portátil 07");
    const prestamo = (id: string, persona: string, estado: string, creado: string) =>
      almacen.guardar(PRESTAMOS, id, { id, equipoId: portatil, persona, devolucion: "2099-11-20", estado, creado });
    await prestamo("p1", "a@empresa.com", "devuelto", "2020-01-01T10:00:00.000Z");
    await prestamo("p3", "c@empresa.com", "prestado", "2020-03-01T10:00:00.000Z");
    await prestamo("p2", "b@empresa.com", "devuelto", "2020-03-01T10:00:00.000Z");
    expect((await obtenerHistorial(almacen, portatil)).map((e) => e.persona)).toEqual(["c@empresa.com", "b@empresa.com", "a@empresa.com"]);
  });

  it("un equipo que no existe lanza «No existe el equipo»", async () => {
    await expect(obtenerHistorial(almacen, "no-existe")).rejects.toThrow("No existe el equipo");
  });
});

describe("datosDelPrestamo", () => {
  it("acepta una devolución anterior a hoy y quita los espacios de la persona", () => {
    expect(datosDelPrestamo({ persona: ` ${LUIS} `, devolucion: "2020-12-10" })).toEqual({ persona: LUIS, devolucion: "2020-12-10" });
  });

  it("sin cuerpo dice que faltan la persona o la fecha", () => {
    for (const cuerpo of [undefined, null, {}]) {
      expect(() => datosDelPrestamo(cuerpo)).toThrow("Faltan la persona o la fecha de devolución");
    }
  });
});

describe("fechaDeDevolucion", () => {
  it("acepta hoy y los días siguientes, y rechaza los anteriores con el reloj fijado", () => {
    expect(fechaDeDevolucion({ devolucion: "2026-12-18" }, "2026-12-18")).toBe("2026-12-18");
    expect(fechaDeDevolucion({ devolucion: "2026-12-19" }, "2026-12-18")).toBe("2026-12-19");
    expect(() => fechaDeDevolucion({ devolucion: "2026-12-17" }, "2026-12-18")).toThrow("La fecha de devolución ya ha pasado");
  });

  it("rechaza lo que no es una fecha AAAA-MM-DD que existe", () => {
    for (const devolucion of ["2026-02-30", "20/11/2099", "2099-13-01", "2099-1-20", 20991120, " 2099-11-20"]) {
      expect(() => fechaDeDevolucion({ devolucion }, "2026-12-18")).toThrow("La fecha de devolución no es válida");
    }
  });

  it("sin fecha dice que falta", () => {
    for (const cuerpo of [undefined, null, {}, { devolucion: "  " }]) {
      expect(() => fechaDeDevolucion(cuerpo, "2026-12-18")).toThrow("Falta la fecha de devolución");
    }
  });
});

describe("esFechaValida", () => {
  it("acepta el 29 de febrero solo en los años bisiestos", () => {
    expect(esFechaValida("2028-02-29")).toBe(true);
    expect(esFechaValida("2027-02-29")).toBe(false);
  });
});

describe("rutas de prestamos sin el servidor", () => {
  it("responden 401 si nadie ha iniciado sesión", async () => {
    const sola = Fastify();
    sola.decorateRequest("persona", null);
    await sola.register(rutas, { almacen });
    for (const url of ["/api/equipos", "/api/prestamos/vencidos", "/api/equipos/e1/historial"]) {
      const respuesta = await sola.inject({ method: "GET", url });
      expect(respuesta.statusCode).toBe(401);
      expect(respuesta.json()).toEqual(SIN_SESION);
    }
    for (const url of ["/api/equipos/e1/entrega", "/api/equipos/e1/prestamo", "/api/equipos/e1/devolucion"]) {
      const respuesta = await sola.inject({ method: "POST", url });
      expect(respuesta.statusCode).toBe(401);
      expect(respuesta.json()).toEqual(SIN_SESION);
    }
    await sola.close();
  });
});

describe("esCuentaDeIT", () => {
  it("compara los correos de CORREOS_IT sin distinguir mayúsculas ni espacios", () => {
    expect(esCuentaDeIT("IT@Empresa.com", "it@empresa.com,inventario@empresa.com")).toBe(true);
    expect(esCuentaDeIT("inventario@empresa.com", " it@empresa.com , Inventario@Empresa.com ")).toBe(true);
  });

  it("no da por IT a quien no está en la lista, ni a nadie sin lista", () => {
    expect(esCuentaDeIT(ANA, "it@empresa.com,inventario@empresa.com")).toBe(false);
    expect(esCuentaDeIT(IT, undefined)).toBe(false);
    expect(esCuentaDeIT("", "it@empresa.com")).toBe(false);
  });
});

describe("hoyEnMadrid", () => {
  it("da la fecha de Madrid, que puede ser el día siguiente al de UTC", () => {
    expect(hoyEnMadrid(new Date("2020-11-20T10:00:00Z"))).toBe("2020-11-20");
    expect(hoyEnMadrid(new Date("2020-11-20T23:30:00Z"))).toBe("2020-11-21");
  });
});

describe("listarVencidos", () => {
  it("da los prestados con la devolución anterior a hoy, del más antiguo al más reciente, sin los de hoy ni los reservados", async () => {
    const monitor = await alta("Monitor 03");
    const portatil = await alta("Portátil 07");
    const proyector = await alta("Proyector 02");
    const camara = await alta("Cámara 01");
    await alta("Teclado 05");
    await almacen.guardar(ESTADOS, monitor, { estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2020-12-10", prestamoId: "p1" });
    await almacen.guardar(ESTADOS, portatil, { estado: "prestado", persona: ANA, devolucion: "2020-12-01", prestamoId: "p2" });
    await almacen.guardar(ESTADOS, proyector, { estado: "prestado", persona: ANA, devolucion: "2020-12-18", prestamoId: "p3" });
    await almacen.guardar(ESTADOS, camara, { estado: "reservado", persona: ANA, devolucion: "2020-12-02", prestamoId: "p4" });
    expect(await listarVencidos(almacen, "2020-12-18")).toEqual([
      { id: portatil, nombre: "Portátil 07", persona: ANA, devolucion: "2020-12-01" },
      { id: monitor, nombre: "Monitor 03", persona: "luis.gil@empresa.com", devolucion: "2020-12-10" },
    ]);
  });
});

describe("listarEquiposConEstado", () => {
  it("da cada equipo con su estado, y la persona y la devolución solo si está reservado o prestado", async () => {
    const portatil = await alta("Portátil 07");
    const proyector = await alta("Proyector 02");
    await almacen.guardar(ESTADOS, proyector, { estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2099-11-20", prestamoId: "p1" });
    expect(await listarEquiposConEstado(almacen)).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "disponible" },
      { id: proyector, nombre: "Proyector 02", estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("un equipo con el estado disponible guardado no lleva persona ni devolución", async () => {
    const monitor = await alta("Monitor 03");
    await almacen.guardar(ESTADOS, monitor, { estado: "disponible" });
    expect(await listarEquiposConEstado(almacen)).toEqual([{ id: monitor, nombre: "Monitor 03", estado: "disponible" }]);
  });
});
