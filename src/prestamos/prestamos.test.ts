// Inicio de sesión con Google en las rutas de prestamos (HU-ACC-01): se simula solo la comprobación de Google; el
// servidor, el verificador y los contextos son los de verdad.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { crearServidor } from "../../app/server.js";
import { verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { esCuentaDeIT, ESTADOS, hoyEnMadrid, listarVencidos } from "./prestamos.js";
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

describe("rutas de prestamos sin el servidor", () => {
  it("responden 401 si nadie ha iniciado sesión", async () => {
    const sola = Fastify();
    sola.decorateRequest("persona", null);
    await sola.register(rutas, { almacen });
    for (const url of ["/api/equipos", "/api/prestamos/vencidos"]) {
      const respuesta = await sola.inject({ method: "GET", url });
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
