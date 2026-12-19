// GET /api/equipos con el servidor de la plantilla y el verificador de Google: solo se simula la comprobación de Google.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { crearServidor } from "../../app/server.js";
import { verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { listarEquiposConEstado, rutas } from "./index.js";

vi.mock("google-auth-library", () => ({
  // El token de prueba es «<correo>|<cliente OAuth>|<verificado>»: Google rechaza el de otro cliente OAuth.
  OAuth2Client: class {
    verifyIdToken({ idToken, audience }: { idToken: string; audience: string }) {
      const [email, cliente, verificado] = idToken.split("|");
      if (cliente !== audience) return Promise.reject(new Error("Wrong recipient"));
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
const IT = "soporte@empresa.com";
const ANA = "ana.perez@empresa.com";
const token = (email: string, cliente = CLIENTE, verificado = "si") => `Bearer ${email}|${cliente}|${verificado}`;

let almacen: Almacen;
let app: FastifyInstance;

const equipos = (authorization?: string) =>
  app.inject({ method: "GET", url: "/api/equipos", headers: authorization ? { authorization } : {} });

async function alta(nombre: string): Promise<string> {
  const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { authorization: token(IT) }, payload: { nombre } });
  return respuesta.json<{ id: string }>().id;
}

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", IT);
  almacen = almacenEnMemoria();
  app = await crearServidor({ googleClientId: CLIENTE, verificarToken: verificadorGoogle(CLIENTE), almacen, contextos: [rutasDeEquipos, rutas] });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

describe("GET /api/equipos (HU-ACC-01)", () => {
  it("la empleada con un token de Google válido y el correo verificado recibe 200 con la lista de equipos", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await equipos(token(ANA));
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("sin equipos, 200 con la lista vacía", async () => {
    const respuesta = await equipos(token(ANA));
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("una petición sin token recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await equipos();
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("un token de Google emitido para otro cliente OAuth recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await equipos(token(ANA, "otro-cliente"));
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("un token de Google con el correo sin verificar recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await equipos(token(ANA, CLIENTE, "no"));
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("listarEquiposConEstado", () => {
  it("da cada equipo por nombre con el estado de su préstamo activo, y disponible si no tiene o ya se devolvió", async () => {
    const proyector = await alta("Proyector 01");
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 03");
    await almacen.guardar("prestamos_prestamos", "p-1", {
      id: "p-1", equipoId: proyector, persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "prestado", creado: "2020-11-01T10:00:00.000Z",
    });
    await almacen.guardar("prestamos_activos", proyector, { prestamoId: "p-1" });
    await almacen.guardar("prestamos_prestamos", "p-2", {
      id: "p-2", equipoId: monitor, persona: ANA, devolucion: "2020-11-20", estado: "devuelto", creado: "2020-11-01T10:00:00.000Z",
    });
    expect(await listarEquiposConEstado(almacen)).toEqual([
      { id: monitor, nombre: "Monitor 03", estado: "disponible" },
      { id: portatil, nombre: "Portátil 07", estado: "disponible" },
      { id: proyector, nombre: "Proyector 01", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });
});
