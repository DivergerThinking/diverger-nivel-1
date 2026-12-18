// Inicio de sesión con Google en las rutas de prestamos (HU-ACC-01): se simula solo la comprobación de Google; el
// servidor, el verificador y los contextos son los de verdad.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { crearServidor } from "../../app/server.js";
import { verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { ESTADOS } from "./prestamos.js";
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

describe("rutas de prestamos sin el servidor", () => {
  it("responden 401 si nadie ha iniciado sesión", async () => {
    const sola = Fastify();
    sola.decorateRequest("persona", null);
    await sola.register(rutas, { almacen });
    const respuesta = await sola.inject({ method: "GET", url: "/api/equipos" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
    await sola.close();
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
