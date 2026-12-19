// GET /api/equipos con el servidor de la plantilla y el verificador de Google: solo se simula la comprobación de Google.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { crearServidor } from "../../app/server.js";
import { verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { listarEquiposConEstado, rutas } from "./index.js";
import {
  entregarEquipo, esFechaReal, hoyEnMadrid, listarVencidos, obtenerHistorial, ocuparEquipo, prestarEquipo, registrarDevolucion,
  solicitarEquipo,
} from "./prestamos.js";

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

describe("operaciones de IT (HU-ACC-02)", () => {
  const vencidos = (authorization: string) =>
    app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: { authorization } });

  it("con CORREOS_IT «it@empresa.com,Soporte@empresa.com», soporte@empresa.com recibe 200 con la lista de préstamos vencidos", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com,Soporte@empresa.com");
    const monitor = await alta("Monitor 03");
    await almacen.guardar("prestamos_prestamos", "p-1", {
      id: "p-1", equipoId: monitor, persona: ANA, devolucion: "2020-11-20", estado: "prestado", creado: "2020-11-01T10:00:00.000Z",
    });
    await almacen.guardar("prestamos_activos", monitor, { prestamoId: "p-1" });
    const respuesta = await vencidos(token("soporte@empresa.com"));
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id: monitor, nombre: "Monitor 03", persona: ANA, devolucion: "2020-11-20" }]);
  });

  it("la empleada ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 «Solo IT puede hacer esto.» al consultar los vencidos", async () => {
    const respuesta = await vencidos(token(ANA));
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("la empleada ana.perez@empresa.com recibe 403 «Solo IT puede hacer esto.» en POST /api/equipos y el equipo no se crea", async () => {
    const respuesta = await app.inject({
      method: "POST", url: "/api/equipos", headers: { authorization: token(ANA) }, payload: { nombre: "Monitor 03" },
    });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await equipos(token(ANA))).json()).toEqual([]);
  });
});

describe("GET /api/prestamos/vencidos (HU-CON-01)", () => {
  const vencidos = (authorization: string) =>
    app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: { authorization } });

  async function prestamo(equipoId: string, devolucion: string, estado: "reservado" | "prestado", persona = ANA) {
    const id = `p-${equipoId}`;
    await almacen.guardar("prestamos_prestamos", id, { id, equipoId, persona, devolucion, estado, creado: "2020-01-01T10:00:00.000Z" });
    await almacen.guardar("prestamos_activos", equipoId, { prestamoId: id });
  }

  it("IT ve «Monitor 03» y después «Portátil 07», cada uno con su persona y fecha, y no ve «Proyector 01», que vence en 2099", async () => {
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 03");
    const proyector = await alta("Proyector 01");
    await prestamo(portatil, "2020-12-10", "prestado", "luis.gomez@empresa.com");
    await prestamo(monitor, "2020-12-01", "prestado");
    await prestamo(proyector, "2099-11-20", "prestado");
    const respuesta = await vencidos(token(IT));
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: monitor, nombre: "Monitor 03", persona: ANA, devolucion: "2020-12-01" },
      { id: portatil, nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2020-12-10" },
    ]);
  });

  it("la lista no incluye «Portátil 07», reservado con una devolución ya pasada", async () => {
    const portatil = await alta("Portátil 07");
    await prestamo(portatil, "2020-12-01", "reservado");
    expect((await vencidos(token(IT))).json()).toEqual([]);
  });

  it("con hoy fijado en Madrid, la lista no incluye «Monitor 03», prestado con devolución hoy", async () => {
    const monitor = await alta("Monitor 03");
    await prestamo(monitor, "2020-12-19", "prestado");
    expect(await listarVencidos(almacen, IT, "2020-12-19")).toEqual({ status: 200, cuerpo: [] });
    expect(await listarVencidos(almacen, IT, "2020-12-20")).toEqual({
      status: 200, cuerpo: [{ id: monitor, nombre: "Monitor 03", persona: ANA, devolucion: "2020-12-19" }],
    });
  });

  it("la empleada ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 con {\"error\": \"Solo IT puede hacer esto.\"}", async () => {
    const respuesta = await vencidos(token(ANA));
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });
});

describe("POST /api/equipos/{id}/solicitud (HU-PRE-01)", () => {
  const LUIS = "luis.gomez@empresa.com";
  const INVENTARIO = "inventario@mi-proyecto.iam.gserviceaccount.com";
  const solicitud = (id: string, email: string, payload: object = { devolucion: "2099-11-20" }) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: token(email) }, payload });

  it("la empleada pide «Portátil 07» disponible con devolución 2099-11-20 y recibe 201 con el equipo reservado a su nombre", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await solicitud(portatil, ANA);
    expect(respuesta.statusCode).toBe(201);
    const reservado = { id: portatil, nombre: "Portátil 07", estado: "reservado", persona: ANA, devolucion: "2099-11-20" };
    expect(respuesta.json()).toEqual(reservado);
    expect((await equipos(token(ANA))).json()).toEqual([reservado]);
  });

  it("con «Portátil 07» reservado a luis.gomez@empresa.com, la empleada recibe 409 «El equipo no está disponible»", async () => {
    const portatil = await alta("Portátil 07");
    expect((await solicitud(portatil, LUIS)).statusCode).toBe(201);
    const respuesta = await solicitud(portatil, ANA);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect((await equipos(token(ANA))).json()).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "reservado", persona: LUIS, devolucion: "2099-11-20" },
    ]);
  });

  it("pedir el equipo «no-existe» recibe 404 «No existe el equipo»", async () => {
    const respuesta = await solicitud("no-existe", ANA);
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("la cuenta de servicio del inventario, en CORREOS_IT, pide «Monitor 03» y queda reservado a nombre de su correo", async () => {
    vi.stubEnv("CORREOS_IT", `${IT},${INVENTARIO}`);
    const monitor = await alta("Monitor 03");
    const respuesta = await solicitud(monitor, INVENTARIO);
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id: monitor, nombre: "Monitor 03", estado: "reservado", persona: INVENTARIO, devolucion: "2099-11-20" });
  });

  it("sin fecha de devolución recibe 400 «Falta la fecha de devolución» y el equipo sigue disponible", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await solicitud(portatil, ANA, {});
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
    expect((await equipos(token(ANA))).json()).toEqual([{ id: portatil, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("con una fecha que no existe recibe 400 «La fecha de devolución no es válida»", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await solicitud(portatil, ANA, { devolucion: "2099-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("con una fecha pasada recibe 400 «La fecha de devolución ya ha pasado»", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await solicitud(portatil, ANA, { devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
  });

  it("sin token recibe 401 «Inicia sesión con Google.»", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${portatil}/solicitud`, payload: { devolucion: "2099-11-20" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("POST /api/equipos/{id}/entrega (HU-PRE-02)", () => {
  const entrega = (id: string, email: string) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: { authorization: token(email) } });
  const reservar = (id: string) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: token(ANA) }, payload: { devolucion: "2099-11-20" } });

  it("con «Portátil 07» reservado a ana.perez@empresa.com con devolución 2099-11-20, IT lo entrega y recibe 200 con el equipo prestado a ella con esa devolución", async () => {
    const portatil = await alta("Portátil 07");
    expect((await reservar(portatil)).statusCode).toBe(201);
    const respuesta = await entrega(portatil, IT);
    expect(respuesta.statusCode).toBe(200);
    const prestado = { id: portatil, nombre: "Portátil 07", estado: "prestado", persona: ANA, devolucion: "2099-11-20" };
    expect(respuesta.json()).toEqual(prestado);
    expect((await equipos(token(ANA))).json()).toEqual([prestado]);
  });

  it("con «Portátil 07» disponible, IT recibe 409 «El equipo no está reservado»", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await entrega(portatil, IT);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    expect((await equipos(token(ANA))).json()).toEqual([{ id: portatil, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("con «Portátil 07» ya prestado, IT recibe 409 «El equipo no está reservado»", async () => {
    const portatil = await alta("Portátil 07");
    await reservar(portatil);
    expect((await entrega(portatil, IT)).statusCode).toBe(200);
    const respuesta = await entrega(portatil, IT);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("entregar el equipo «no-existe» recibe 404 «No existe el equipo»", async () => {
    const respuesta = await entrega("no-existe", IT);
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 «Solo IT puede hacer esto.» y el equipo sigue reservado", async () => {
    const portatil = await alta("Portátil 07");
    await reservar(portatil);
    const respuesta = await entrega(portatil, ANA);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await equipos(token(ANA))).json()).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "reservado", persona: ANA, devolucion: "2099-11-20" },
    ]);
  });

  it("sin token recibe 401 «Inicia sesión con Google.»", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${portatil}/entrega` });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("POST /api/equipos/{id}/devolucion (HU-PRE-04)", () => {
  const devolucion = (id: string, email: string) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: { authorization: token(email) } });
  const reservar = (id: string) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: token(ANA) }, payload: { devolucion: "2099-11-20" } });
  const prestar = async (id: string) => {
    await reservar(id);
    await app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: { authorization: token(IT) } });
  };

  it("con «Portátil 07» prestado a ana.perez@empresa.com con devolución 2099-11-20, IT apunta su devolución y recibe 200 con el equipo disponible, sin persona ni fecha", async () => {
    const portatil = await alta("Portátil 07");
    await prestar(portatil);
    const respuesta = await devolucion(portatil, IT);
    expect(respuesta.statusCode).toBe(200);
    const disponible = { id: portatil, nombre: "Portátil 07", estado: "disponible" };
    expect(respuesta.json()).toEqual(disponible);
    expect((await equipos(token(ANA))).json()).toEqual([disponible]);
  });

  it("el préstamo devuelto queda guardado como devuelto y el equipo se puede volver a pedir", async () => {
    const portatil = await alta("Portátil 07");
    await prestar(portatil);
    await devolucion(portatil, IT);
    expect(await almacen.listar("prestamos_prestamos")).toEqual([expect.objectContaining({ equipoId: portatil, persona: ANA, estado: "devuelto" })]);
    expect((await reservar(portatil)).statusCode).toBe(201);
  });

  it("con «Portátil 07» reservado a ana.perez@empresa.com, IT recibe 409 «El equipo no está prestado» y sigue reservado", async () => {
    const portatil = await alta("Portátil 07");
    await reservar(portatil);
    const respuesta = await devolucion(portatil, IT);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
    expect((await equipos(token(ANA))).json()).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "reservado", persona: ANA, devolucion: "2099-11-20" },
    ]);
  });

  it("con «Portátil 07» disponible, IT recibe 409 «El equipo no está prestado»", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await devolucion(portatil, IT);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("apuntar la devolución del equipo «no-existe» recibe 404 «No existe el equipo»", async () => {
    const respuesta = await devolucion("no-existe", IT);
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 «Solo IT puede hacer esto.» y el equipo sigue prestado", async () => {
    const portatil = await alta("Portátil 07");
    await prestar(portatil);
    const respuesta = await devolucion(portatil, ANA);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await equipos(token(ANA))).json()).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "prestado", persona: ANA, devolucion: "2099-11-20" },
    ]);
  });

  it("sin token recibe 401 «Inicia sesión con Google.»", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${portatil}/devolucion` });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("POST /api/equipos/{id}/prestamo (HU-PRE-03)", () => {
  const LUIS = "luis.gomez@empresa.com";
  const prestamo = (id: string, email: string, payload: object = { persona: ANA, devolucion: "2099-11-20" }) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, headers: { authorization: token(email) }, payload });

  it("con «Monitor 03» disponible, IT se lo presta a ana.perez@empresa.com con devolución 2099-11-20 y recibe 201 con el equipo prestado a ella con esa devolución", async () => {
    const monitor = await alta("Monitor 03");
    const respuesta = await prestamo(monitor, IT);
    expect(respuesta.statusCode).toBe(201);
    const prestado = { id: monitor, nombre: "Monitor 03", estado: "prestado", persona: ANA, devolucion: "2099-11-20" };
    expect(respuesta.json()).toEqual(prestado);
    expect((await equipos(token(ANA))).json()).toEqual([prestado]);
  });

  it("con hoy fijado en Madrid, IT presta «Monitor 03» con una devolución anterior a hoy, recibe 201 y el préstamo aparece entre los vencidos", async () => {
    const monitor = await alta("Monitor 03");
    const respuesta = await prestamo(monitor, IT, { persona: ANA, devolucion: "2020-12-10" });
    expect(respuesta.statusCode).toBe(201);
    expect(await listarVencidos(almacen, IT, "2020-12-19")).toEqual({
      status: 200, cuerpo: [{ id: monitor, nombre: "Monitor 03", persona: ANA, devolucion: "2020-12-10" }],
    });
  });

  it("con «Monitor 03» reservado a luis.gomez@empresa.com, IT recibe 409 «El equipo no está disponible» y sigue reservado a él", async () => {
    const monitor = await alta("Monitor 03");
    await solicitarEquipo(almacen, LUIS, monitor, { devolucion: "2099-11-20" });
    const respuesta = await prestamo(monitor, IT);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect((await equipos(token(ANA))).json()).toEqual([
      { id: monitor, nombre: "Monitor 03", estado: "reservado", persona: LUIS, devolucion: "2099-11-20" },
    ]);
  });

  it("sin indicar la persona, o sin la fecha de devolución, IT recibe 400 «Faltan la persona o la fecha de devolución» y el equipo sigue disponible", async () => {
    const monitor = await alta("Monitor 03");
    for (const payload of [{ devolucion: "2099-11-20" }, { persona: "", devolucion: "2099-11-20" }, { persona: ANA }, { persona: ANA, devolucion: "" }, {}]) {
      const respuesta = await prestamo(monitor, IT, payload);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    }
    expect((await equipos(token(ANA))).json()).toEqual([{ id: monitor, nombre: "Monitor 03", estado: "disponible" }]);
  });

  it("con devolución 2026-02-30 IT recibe 400 «La fecha de devolución no es válida»", async () => {
    const monitor = await alta("Monitor 03");
    for (const devolucion of ["2026-02-30", "20/11/2099", 20991120]) {
      const respuesta = await prestamo(monitor, IT, { persona: ANA, devolucion });
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    }
    expect(await almacen.listar("prestamos_prestamos")).toEqual([]);
  });

  it("prestar el equipo «no-existe» recibe 404 «No existe el equipo»", async () => {
    const respuesta = await prestamo("no-existe", IT);
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 «Solo IT puede hacer esto.» al prestar «Monitor 03» a luis.gomez@empresa.com y el equipo sigue disponible", async () => {
    const monitor = await alta("Monitor 03");
    const respuesta = await prestamo(monitor, ANA, { persona: LUIS, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await equipos(token(ANA))).json()).toEqual([{ id: monitor, nombre: "Monitor 03", estado: "disponible" }]);
  });

  it("sin token recibe 401 «Inicia sesión con Google.»", async () => {
    const monitor = await alta("Monitor 03");
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${monitor}/prestamo`, payload: { persona: ANA, devolucion: "2099-11-20" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("prestarEquipo", () => {
  it("con dos préstamos a la vez del mismo equipo disponible, uno lo presta y el otro recibe 409", async () => {
    const monitor = await alta("Monitor 03");
    const resultados = await Promise.all([
      prestarEquipo(almacen, IT, monitor, { persona: ANA, devolucion: "2099-11-20" }, IT),
      prestarEquipo(almacen, IT, monitor, { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }, IT),
    ]);
    expect(resultados.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await almacen.listar("prestamos_prestamos")).toHaveLength(1);
  });
});

describe("evitar que un equipo se preste dos veces a la vez (HU-PRE-05)", () => {
  const LUIS = "luis.gomez@empresa.com";
  const solicitud = (id: string, email: string) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: token(email) }, payload: { devolucion: "2099-11-20" } });

  it("con «Portátil 07» disponible y dos solicitudes simultáneas de ana.perez@empresa.com y luis.gomez@empresa.com, exactamente una es 201 con el equipo reservado y GET /api/equipos lo muestra a nombre de esa persona", async () => {
    const portatil = await alta("Portátil 07");
    const respuestas = await Promise.all([solicitud(portatil, ANA), solicitud(portatil, LUIS)]);
    expect(respuestas.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    const ganadora = respuestas.find((r) => r.statusCode === 201);
    const reservado = ganadora?.json<{ persona: string }>();
    expect(reservado).toEqual({ id: portatil, nombre: "Portátil 07", estado: "reservado", persona: reservado?.persona, devolucion: "2099-11-20" });
    expect([ANA, LUIS]).toContain(reservado?.persona);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
    expect((await equipos(token(ANA))).json()).toEqual([reservado]);
    expect(await almacen.listar("prestamos_activos")).toHaveLength(1);
  });

  it("con una solicitud de ana.perez@empresa.com y un préstamo en el mostrador a luis.gomez@empresa.com simultáneos, la que no sale bien recibe 409 «El equipo no está disponible» y el equipo queda a nombre de una sola persona", async () => {
    const portatil = await alta("Portátil 07");
    const [pedido, mostrador] = await Promise.all([
      solicitarEquipo(almacen, ANA, portatil, { devolucion: "2099-11-20" }),
      ocuparEquipo(almacen, portatil, LUIS, "2099-11-20", "prestado"),
    ]);
    const resultados = [pedido, mostrador];
    expect(resultados.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(resultados.find((r) => r.status === 409)?.cuerpo).toEqual({ error: "El equipo no está disponible" });
    const lista = (await equipos(token(ANA))).json<{ persona: string }[]>();
    expect(lista).toHaveLength(1);
    expect(lista[0]).toEqual(resultados.find((r) => r.status === 201)?.cuerpo);
    expect(await almacen.listar("prestamos_prestamos")).toHaveLength(1);
  });

  it("con muchas solicitudes simultáneas sobre el mismo equipo, solo una lo reserva", async () => {
    const portatil = await alta("Portátil 07");
    const respuestas = await Promise.all(Array.from({ length: 10 }, (_, i) => solicitud(portatil, `persona${String(i)}@empresa.com`)));
    expect(respuestas.filter((r) => r.statusCode === 201)).toHaveLength(1);
    expect(respuestas.filter((r) => r.statusCode === 409)).toHaveLength(9);
    expect(await almacen.listar("prestamos_prestamos")).toHaveLength(1);
  });
});

describe("ocuparEquipo", () => {
  it("presta en el mostrador un equipo disponible a la persona con su devolución", async () => {
    const portatil = await alta("Portátil 07");
    expect(await ocuparEquipo(almacen, portatil, ANA, "2099-11-20", "prestado")).toEqual({
      status: 201, cuerpo: { id: portatil, nombre: "Portátil 07", estado: "prestado", persona: ANA, devolucion: "2099-11-20" },
    });
  });

  it("sobre un equipo reservado responde 409 «El equipo no está disponible» y no crea otro préstamo", async () => {
    const portatil = await alta("Portátil 07");
    await solicitarEquipo(almacen, ANA, portatil, { devolucion: "2099-11-20" });
    expect(await ocuparEquipo(almacen, portatil, "luis.gomez@empresa.com", "2099-11-20", "prestado")).toEqual({
      status: 409, cuerpo: { error: "El equipo no está disponible" },
    });
    expect(await almacen.listar("prestamos_prestamos")).toHaveLength(1);
  });

  it("sobre el equipo «no-existe» responde 404 «No existe el equipo»", async () => {
    expect(await ocuparEquipo(almacen, "no-existe", ANA, "2099-11-20", "prestado")).toEqual({
      status: 404, cuerpo: { error: "No existe el equipo" },
    });
  });
});

describe("registrarDevolucion", () => {
  it("con dos devoluciones a la vez del mismo equipo prestado, una lo deja disponible y la otra recibe 409", async () => {
    const portatil = await alta("Portátil 07");
    await solicitarEquipo(almacen, ANA, portatil, { devolucion: "2099-11-20" });
    await entregarEquipo(almacen, IT, portatil, IT);
    const resultados = await Promise.all([registrarDevolucion(almacen, IT, portatil, IT), registrarDevolucion(almacen, IT, portatil, IT)]);
    expect(resultados.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});

describe("entregarEquipo", () => {
  it("con dos entregas a la vez del mismo equipo reservado, una lo presta y la otra recibe 409", async () => {
    const portatil = await alta("Portátil 07");
    await solicitarEquipo(almacen, ANA, portatil, { devolucion: "2099-11-20" });
    const resultados = await Promise.all([entregarEquipo(almacen, IT, portatil, IT), entregarEquipo(almacen, IT, portatil, IT)]);
    expect(resultados.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});

describe("solicitarEquipo", () => {
  it("admite como devolución el día de hoy en Madrid y rechaza el anterior", async () => {
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 03");
    expect(await solicitarEquipo(almacen, ANA, portatil, { devolucion: "2020-12-18" }, "2020-12-19")).toEqual({
      status: 400, cuerpo: { error: "La fecha de devolución ya ha pasado" },
    });
    expect(await solicitarEquipo(almacen, ANA, monitor, { devolucion: "2020-12-19" }, "2020-12-19")).toEqual({
      status: 201, cuerpo: { id: monitor, nombre: "Monitor 03", estado: "reservado", persona: ANA, devolucion: "2020-12-19" },
    });
  });

  it("con dos solicitudes a la vez sobre el mismo equipo, una lo reserva y la otra recibe 409", async () => {
    const portatil = await alta("Portátil 07");
    const resultados = await Promise.all([
      solicitarEquipo(almacen, ANA, portatil, { devolucion: "2099-11-20" }),
      solicitarEquipo(almacen, "luis.gomez@empresa.com", portatil, { devolucion: "2099-11-20" }),
    ]);
    expect(resultados.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await almacen.listar("prestamos_prestamos")).toHaveLength(1);
  });

  it("un equipo cuyo préstamo activo ya se devolvió se puede pedir", async () => {
    const portatil = await alta("Portátil 07");
    await almacen.guardar("prestamos_prestamos", "p-1", {
      id: "p-1", equipoId: portatil, persona: "luis.gomez@empresa.com", devolucion: "2020-11-01", estado: "devuelto", creado: "2020-10-01T10:00:00.000Z",
    });
    await almacen.guardar("prestamos_activos", portatil, { prestamoId: "p-1" });
    expect((await solicitarEquipo(almacen, ANA, portatil, { devolucion: "2099-11-20" })).status).toBe(201);
  });
});

describe("validar la fecha de devolución al pedir un equipo (HU-PRE-06)", () => {
  const solicitud = (id: string, payload: object) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { authorization: token(ANA) }, payload });

  it("con hoy fijado en Madrid, pedir con devolución hoy recibe 201 con el equipo reservado y esa devolución", async () => {
    const portatil = await alta("Portátil 07");
    const hoy = hoyEnMadrid(new Date("2020-12-18T23:30:00.000Z"));
    expect(await solicitarEquipo(almacen, ANA, portatil, { devolucion: "2020-12-19" }, hoy)).toEqual({
      status: 201, cuerpo: { id: portatil, nombre: "Portátil 07", estado: "reservado", persona: ANA, devolucion: "2020-12-19" },
    });
  });

  it("con devolución 2026-02-30 recibe 400 «La fecha de devolución no es válida» y el equipo sigue disponible", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await solicitud(portatil, { devolucion: "2026-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    expect((await equipos(token(ANA))).json()).toEqual([{ id: portatil, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("con una devolución que no es AAAA-MM-DD o no es un texto recibe 400 «La fecha de devolución no es válida»", async () => {
    const portatil = await alta("Portátil 07");
    for (const devolucion of ["20/11/2099", 20991120, "2099-1-2"]) {
      const respuesta = await solicitud(portatil, { devolucion });
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    }
  });

  it("con hoy fijado en Madrid, pedir con devolución de ayer recibe 400 «La fecha de devolución ya ha pasado» y no reserva", async () => {
    const portatil = await alta("Portátil 07");
    expect(await solicitarEquipo(almacen, ANA, portatil, { devolucion: "2020-12-18" }, "2020-12-19")).toEqual({
      status: 400, cuerpo: { error: "La fecha de devolución ya ha pasado" },
    });
    expect(await almacen.listar("prestamos_prestamos")).toEqual([]);
  });

  it("sin fecha de devolución, o vacía, recibe 400 «Falta la fecha de devolución»", async () => {
    const portatil = await alta("Portátil 07");
    for (const payload of [{}, { devolucion: "" }, { devolucion: null }]) {
      const respuesta = await solicitud(portatil, payload);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
    }
  });
});

describe("esFechaReal", () => {
  it("acepta una fecha AAAA-MM-DD que existe y rechaza las que no existen o no tienen ese formato", () => {
    expect(esFechaReal("2099-11-20")).toBe(true);
    expect(esFechaReal("2096-02-29")).toBe(true);
    expect(esFechaReal("2099-02-29")).toBe(false);
    expect(esFechaReal("2026-02-30")).toBe(false);
    expect(esFechaReal("2099-13-01")).toBe(false);
    expect(esFechaReal("20-11-2099")).toBe(false);
  });
});

describe("listarVencidos", () => {
  it("da los prestados con devolución anterior a hoy, del más antiguo al más reciente, sin los reservados ni los que vencen hoy", async () => {
    const monitor = await alta("Monitor 03");
    const portatil = await alta("Portátil 07");
    const proyector = await alta("Proyector 01");
    const raton = await alta("Ratón 02");
    const tablet = await alta("Tablet 01");
    const prestamo = (id: string, equipoId: string, devolucion: string, estado: string) =>
      almacen.guardar("prestamos_prestamos", id, { id, equipoId, persona: ANA, devolucion, estado, creado: "2020-01-01T10:00:00.000Z" });
    await prestamo("p-1", portatil, "2020-12-10", "prestado");
    await prestamo("p-2", monitor, "2020-12-01", "prestado");
    await prestamo("p-3", proyector, "2099-11-20", "prestado");
    await prestamo("p-4", raton, "2020-12-01", "reservado");
    await prestamo("p-5", tablet, "2020-12-19", "prestado");
    await prestamo("p-6", tablet, "2020-11-01", "devuelto");
    expect(await listarVencidos(almacen, IT, "2020-12-19")).toEqual({
      status: 200,
      cuerpo: [
        { id: monitor, nombre: "Monitor 03", persona: ANA, devolucion: "2020-12-01" },
        { id: portatil, nombre: "Portátil 07", persona: ANA, devolucion: "2020-12-10" },
      ],
    });
  });

  it("a una cuenta que no es de IT le responde 403 «Solo IT puede hacer esto.»", async () => {
    expect(await listarVencidos(almacen, ANA, "2020-12-19")).toEqual({ status: 403, cuerpo: { error: "Solo IT puede hacer esto." } });
  });
});

describe("GET /api/equipos/{id}/historial (HU-CON-02)", () => {
  const LUIS = "luis.gomez@empresa.com";
  const historial = (id: string, email: string) =>
    app.inject({ method: "GET", url: `/api/equipos/${id}/historial`, headers: { authorization: token(email) } });

  it("con «Portátil 07» prestado y devuelto por luis.gomez@empresa.com con devolución 2026-11-01 y ahora reservado a ana.perez@empresa.com con devolución 2099-11-20, IT ve primero el de ana.perez@empresa.com reservado y después el de luis.gomez@empresa.com devuelto", async () => {
    const portatil = await alta("Portátil 07");
    await app.inject({
      method: "POST", url: `/api/equipos/${portatil}/prestamo`, headers: { authorization: token(IT) }, payload: { persona: LUIS, devolucion: "2026-11-01" },
    });
    await app.inject({ method: "POST", url: `/api/equipos/${portatil}/devolucion`, headers: { authorization: token(IT) } });
    await app.inject({
      method: "POST", url: `/api/equipos/${portatil}/solicitud`, headers: { authorization: token(ANA) }, payload: { devolucion: "2099-11-20" },
    });
    const respuesta = await historial(portatil, IT);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: ANA, devolucion: "2099-11-20", estado: "reservado" },
      { persona: LUIS, devolucion: "2026-11-01", estado: "devuelto" },
    ]);
  });

  it("un equipo que nunca se ha prestado tiene el historial vacío", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await historial(portatil, IT);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("el historial del equipo «no-existe» recibe 404 con {\"error\": \"No existe el equipo\"}", async () => {
    const respuesta = await historial("no-existe", IT);
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("la empleada ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 con {\"error\": \"Solo IT puede hacer esto.\"} al consultar el historial de «Portátil 07»", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await historial(portatil, ANA);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin token recibe 401 «Inicia sesión con Google.»", async () => {
    const portatil = await alta("Portátil 07");
    const respuesta = await app.inject({ method: "GET", url: `/api/equipos/${portatil}/historial` });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("obtenerHistorial", () => {
  it("da solo los préstamos del equipo, del más reciente al más antiguo, y con el mismo instante el no devuelto primero", async () => {
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 03");
    const prestamo = (id: string, equipoId: string, persona: string, estado: string, creado: string) =>
      almacen.guardar("prestamos_prestamos", id, { id, equipoId, persona, devolucion: "2020-11-01", estado, creado });
    await prestamo("p-1", portatil, "uno@empresa.com", "devuelto", "2020-01-01T10:00:00.000Z");
    await prestamo("p-2", portatil, "tres@empresa.com", "devuelto", "2020-03-01T10:00:00.000Z");
    await prestamo("p-3", portatil, "dos@empresa.com", "devuelto", "2020-02-01T10:00:00.000Z");
    await prestamo("p-4", portatil, "cuatro@empresa.com", "prestado", "2020-03-01T10:00:00.000Z");
    await prestamo("p-5", monitor, ANA, "prestado", "2020-04-01T10:00:00.000Z");
    expect(await obtenerHistorial(almacen, IT, portatil)).toEqual({
      status: 200,
      cuerpo: [
        { persona: "cuatro@empresa.com", devolucion: "2020-11-01", estado: "prestado" },
        { persona: "tres@empresa.com", devolucion: "2020-11-01", estado: "devuelto" },
        { persona: "dos@empresa.com", devolucion: "2020-11-01", estado: "devuelto" },
        { persona: "uno@empresa.com", devolucion: "2020-11-01", estado: "devuelto" },
      ],
    });
  });

  it("a una cuenta que no es de IT le responde 403 «Solo IT puede hacer esto.», aunque el equipo no exista", async () => {
    expect(await obtenerHistorial(almacen, ANA, "no-existe")).toEqual({ status: 403, cuerpo: { error: "Solo IT puede hacer esto." } });
  });
});

describe("hoyEnMadrid", () => {
  it("es el día en Madrid, que ya ha cambiado cuando en UTC aún es el día anterior", () => {
    expect(hoyEnMadrid(new Date("2020-12-18T23:30:00.000Z"))).toBe("2020-12-19");
    expect(hoyEnMadrid(new Date("2020-12-19T12:00:00.000Z"))).toBe("2020-12-19");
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
