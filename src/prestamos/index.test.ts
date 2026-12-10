import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearServidor } from "../../app/server.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import type { Persona } from "../../lib/auth.js";
import { rutas } from "./index.js";

const IT: Persona = { email: "it@empresa.com", nombre: "IT" };
const EMPLEADA: Persona = { email: "ana.perez@empresa.com", nombre: "Ana" };
const PERSONAS = new Map<string, Persona>([
  ["token-de-it", IT],
  ["token-de-ana", EMPLEADA],
]);

beforeEach(() => {
  vi.stubEnv("CORREOS_IT", "it@empresa.com");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

async function servidor(almacen: Almacen = almacenEnMemoria()) {
  return crearServidor({
    googleClientId: "cliente-de-prueba",
    verificarToken: (token) => Promise.resolve(PERSONAS.get(token) ?? null),
    almacen,
    contextos: [rutas],
    logger: false,
  });
}

/** El cuerpo de la respuesta, sin dar por bueno su formato. */
function cuerpoDe(respuesta: { body: string }): unknown {
  return JSON.parse(respuesta.body);
}

describe("GET /api/equipos", () => {
  it("responde 200 con los equipos y su estado a una persona con sesión", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    await almacen.guardar("equipos", "eq-2", { id: "eq-2", nombre: "Monitor 02" });
    await almacen.guardar("prestamos_equipos", "eq-2", {
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2099-11-20",
    });
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer token-de-ana" } });
    expect(respuesta.statusCode).toBe(200);
    expect(cuerpoDe(respuesta)).toEqual([
      { id: "eq-1", nombre: "Portátil 07", estado: "disponible" },
      { id: "eq-2", nombre: "Monitor 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("responde 401 con «Inicia sesión con Google.» sin token de identidad", async () => {
    const app = await servidor();
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos" });
    expect(respuesta.statusCode).toBe(401);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Inicia sesión con Google." });
  });

  it("responde 401 también con la ruta codificada /%61pi/equipos, que el router resuelve igual", async () => {
    const app = await servidor();
    const respuesta = await app.inject({ method: "GET", url: "/%61pi/equipos" });
    expect(respuesta.statusCode).toBe(401);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("GET /api/prestamos/vencidos", () => {
  it("responde 200 con los préstamos vencidos a IT, del más antiguo al más reciente", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    await almacen.guardar("equipos", "eq-2", { id: "eq-2", nombre: "Portátil 07" });
    await almacen.guardar("equipos", "eq-3", { id: "eq-3", nombre: "Proyector 01" });
    await almacen.guardar("prestamos_equipos", "eq-1", {
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2000-12-01",
    });
    await almacen.guardar("prestamos_equipos", "eq-2", {
      estado: "prestado",
      persona: "ana.perez@empresa.com",
      devolucion: "2000-11-20",
    });
    await almacen.guardar("prestamos_equipos", "eq-3", {
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2099-12-09",
    });
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "GET",
      url: "/api/prestamos/vencidos",
      headers: { authorization: "Bearer token-de-it" },
    });
    expect(respuesta.statusCode).toBe(200);
    expect(cuerpoDe(respuesta)).toEqual([
      { id: "eq-2", nombre: "Portátil 07", persona: "ana.perez@empresa.com", devolucion: "2000-11-20" },
      { id: "eq-1", nombre: "Monitor 02", persona: "luis.gomez@empresa.com", devolucion: "2000-12-01" },
    ]);
  });

  it("responde 403 con «Solo IT puede hacer esto.» a una cuenta que no está en CORREOS_IT", async () => {
    const app = await servidor();
    const respuesta = await app.inject({
      method: "GET",
      url: "/api/prestamos/vencidos",
      headers: { authorization: "Bearer token-de-ana" },
    });
    expect(respuesta.statusCode).toBe(403);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("responde 401 «Inicia sesión con Google.» sin token de identidad", async () => {
    const app = await servidor();
    const respuesta = await app.inject({ method: "GET", url: "/api/prestamos/vencidos" });
    expect(respuesta.statusCode).toBe(401);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("POST /api/equipos/{id}/solicitud", () => {
  const CABECERAS = { authorization: "Bearer token-de-ana" };

  it("responde 201 con el equipo reservado a nombre de la empleada con sesión", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/solicitud",
      headers: CABECERAS,
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(201);
    expect(cuerpoDe(respuesta)).toEqual({
      id: "eq-1",
      nombre: "Portátil 07",
      estado: "reservado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
  });

  it("responde 409 «El equipo no está disponible» si el equipo ya está reservado", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    await almacen.guardar("prestamos_equipos", "eq-1", {
      estado: "reservado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2099-11-20",
    });
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/solicitud",
      headers: CABECERAS,
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(409);
    expect(cuerpoDe(respuesta)).toEqual({ error: "El equipo no está disponible" });
  });

  it("responde 404 «No existe el equipo» si no existe", async () => {
    const app = await servidor();
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/no-existe/solicitud",
      headers: CABECERAS,
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(404);
    expect(cuerpoDe(respuesta)).toEqual({ error: "No existe el equipo" });
  });

  it("responde 400 «Falta la fecha de devolución» si no la trae", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/eq-1/solicitud", headers: CABECERAS, payload: {} });
    expect(respuesta.statusCode).toBe(400);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Falta la fecha de devolución" });
  });

  it("responde 400 «La fecha de devolución no es válida» si la fecha no existe en el calendario", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/solicitud",
      headers: CABECERAS,
      payload: { devolucion: "2099-02-30" },
    });
    expect(respuesta.statusCode).toBe(400);
    expect(cuerpoDe(respuesta)).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("responde 400 «La fecha de devolución ya ha pasado» si la fecha es anterior a hoy", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/solicitud",
      headers: CABECERAS,
      payload: { devolucion: "2020-11-20" },
    });
    expect(respuesta.statusCode).toBe(400);
    expect(cuerpoDe(respuesta)).toEqual({ error: "La fecha de devolución ya ha pasado" });
  });

  it("responde 401 «Inicia sesión con Google.» sin token de identidad", async () => {
    const app = await servidor();
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/solicitud",
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(401);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("POST /api/equipos/{id}/entrega", () => {
  const CABECERAS_IT = { authorization: "Bearer token-de-it" };

  /** Un equipo reservado por la empleada hasta 2099-11-20. */
  async function almacenConReserva(): Promise<Almacen> {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    await almacen.guardar("prestamos_equipos", "eq-1", {
      estado: "reservado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
    return almacen;
  }

  it("responde 200 con el equipo prestado a la persona de la reserva", async () => {
    const app = await servidor(await almacenConReserva());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/eq-1/entrega", headers: CABECERAS_IT });
    expect(respuesta.statusCode).toBe(200);
    expect(cuerpoDe(respuesta)).toEqual({
      id: "eq-1",
      nombre: "Portátil 07",
      estado: "prestado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
  });

  it("responde 409 «El equipo no está reservado» si el equipo está disponible", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/eq-1/entrega", headers: CABECERAS_IT });
    expect(respuesta.statusCode).toBe(409);
    expect(cuerpoDe(respuesta)).toEqual({ error: "El equipo no está reservado" });
  });

  it("responde 404 «No existe el equipo» si no existe", async () => {
    const app = await servidor();
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/no-existe/entrega", headers: CABECERAS_IT });
    expect(respuesta.statusCode).toBe(404);
    expect(cuerpoDe(respuesta)).toEqual({ error: "No existe el equipo" });
  });

  it("responde 403 con «Solo IT puede hacer esto.» a una cuenta que no está en CORREOS_IT, y no entrega el equipo", async () => {
    const almacen = await almacenConReserva();
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/entrega",
      headers: { authorization: "Bearer token-de-ana" },
    });
    expect(respuesta.statusCode).toBe(403);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener("prestamos_equipos", "eq-1")).toMatchObject({ estado: "reservado" });
  });

  it("responde 401 «Inicia sesión con Google.» sin token", async () => {
    const app = await servidor(await almacenConReserva());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/eq-1/entrega" });
    expect(respuesta.statusCode).toBe(401);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("POST /api/equipos/{id}/devolucion", () => {
  const CABECERAS_IT = { authorization: "Bearer token-de-it" };

  /** Un equipo prestado a la empleada hasta 2099-11-20. */
  async function almacenConPrestamo(): Promise<Almacen> {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    await almacen.guardar("prestamos_equipos", "eq-1", {
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2099-11-20",
    });
    return almacen;
  }

  it("responde 200 con el equipo disponible, sin persona ni devolución", async () => {
    const almacen = await almacenConPrestamo();
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/eq-1/devolucion", headers: CABECERAS_IT });
    expect(respuesta.statusCode).toBe(200);
    expect(cuerpoDe(respuesta)).toEqual({ id: "eq-1", nombre: "Monitor 02", estado: "disponible" });
    expect(await almacen.obtener("prestamos_equipos", "eq-1")).toBeUndefined();
  });

  it("responde 409 «El equipo no está prestado» si el equipo está disponible", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/eq-1/devolucion", headers: CABECERAS_IT });
    expect(respuesta.statusCode).toBe(409);
    expect(cuerpoDe(respuesta)).toEqual({ error: "El equipo no está prestado" });
  });

  it("responde 404 «No existe el equipo» si no existe", async () => {
    const app = await servidor();
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/no-existe/devolucion", headers: CABECERAS_IT });
    expect(respuesta.statusCode).toBe(404);
    expect(cuerpoDe(respuesta)).toEqual({ error: "No existe el equipo" });
  });

  it("responde 403 con «Solo IT puede hacer esto.» a una cuenta que no está en CORREOS_IT, y no devuelve el equipo", async () => {
    const almacen = await almacenConPrestamo();
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/devolucion",
      headers: { authorization: "Bearer token-de-ana" },
    });
    expect(respuesta.statusCode).toBe(403);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener("prestamos_equipos", "eq-1")).toMatchObject({ estado: "prestado" });
  });

  it("responde 401 «Inicia sesión con Google.» sin token", async () => {
    const app = await servidor(await almacenConPrestamo());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/eq-1/devolucion" });
    expect(respuesta.statusCode).toBe(401);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("POST /api/equipos/{id}/prestamo", () => {
  const CABECERAS_IT = { authorization: "Bearer token-de-it" };

  async function almacenConEquipo(): Promise<Almacen> {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Monitor 02" });
    return almacen;
  }

  it("responde 201 con el equipo prestado a la persona indicada", async () => {
    const app = await servidor(await almacenConEquipo());
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/prestamo",
      headers: CABECERAS_IT,
      payload: { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(201);
    expect(cuerpoDe(respuesta)).toEqual({
      id: "eq-1",
      nombre: "Monitor 02",
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2099-11-20",
    });
  });

  it("acepta una devolución pasada, que queda entre los vencidos", async () => {
    const app = await servidor(await almacenConEquipo());
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/prestamo",
      headers: CABECERAS_IT,
      payload: { persona: "luis.gomez@empresa.com", devolucion: "2000-01-01" },
    });
    expect(respuesta.statusCode).toBe(201);
    expect(cuerpoDe(respuesta)).toMatchObject({ estado: "prestado", devolucion: "2000-01-01" });
  });

  it("responde 409 «El equipo no está disponible» si el equipo está reservado", async () => {
    const almacen = await almacenConEquipo();
    await almacen.guardar("prestamos_equipos", "eq-1", {
      estado: "reservado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/prestamo",
      headers: CABECERAS_IT,
      payload: { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(409);
    expect(cuerpoDe(respuesta)).toEqual({ error: "El equipo no está disponible" });
  });

  it("responde 400 «Faltan la persona o la fecha de devolución» si no trae la persona", async () => {
    const app = await servidor(await almacenConEquipo());
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/prestamo",
      headers: CABECERAS_IT,
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(400);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Faltan la persona o la fecha de devolución" });
  });

  it("responde 400 «La fecha de devolución no es válida» si la fecha no existe en el calendario", async () => {
    const app = await servidor(await almacenConEquipo());
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/prestamo",
      headers: CABECERAS_IT,
      payload: { persona: "luis.gomez@empresa.com", devolucion: "2026-02-30" },
    });
    expect(respuesta.statusCode).toBe(400);
    expect(cuerpoDe(respuesta)).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("responde 404 «No existe el equipo» si no existe", async () => {
    const app = await servidor();
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/no-existe/prestamo",
      headers: CABECERAS_IT,
      payload: { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(404);
    expect(cuerpoDe(respuesta)).toEqual({ error: "No existe el equipo" });
  });

  it("responde 403 con «Solo IT puede hacer esto.» a una cuenta que no está en CORREOS_IT, y no presta el equipo", async () => {
    const almacen = await almacenConEquipo();
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/prestamo",
      headers: { authorization: "Bearer token-de-ana" },
      payload: { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(403);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener("prestamos_equipos", "eq-1")).toBeUndefined();
  });

  it("responde 401 «Inicia sesión con Google.» sin token", async () => {
    const app = await servidor(await almacenConEquipo());
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/prestamo",
      payload: { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(401);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("GET /api/equipos/{id}/historial", () => {
  const CABECERAS_IT = { authorization: "Bearer token-de-it" };

  /** Un equipo con dos préstamos en el historial: el de Luis, devuelto, y el de Ana, reservado, que es el más reciente. */
  async function almacenConHistorial(): Promise<Almacen> {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    await almacen.guardar("prestamos", "h-1", {
      equipo: "eq-1",
      persona: "luis.gomez@empresa.com",
      devolucion: "2026-11-20",
      estado: "devuelto",
      inicio: "2026-11-01T10:00:00.000Z",
    });
    await almacen.guardar("prestamos", "h-2", {
      equipo: "eq-1",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
      estado: "reservado",
      inicio: "2026-12-01T10:00:00.000Z",
    });
    return almacen;
  }

  it("responde 200 con los préstamos del más reciente al más antiguo, a IT", async () => {
    const app = await servidor(await almacenConHistorial());
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos/eq-1/historial", headers: CABECERAS_IT });
    expect(respuesta.statusCode).toBe(200);
    expect(cuerpoDe(respuesta)).toEqual([
      { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
      { persona: "luis.gomez@empresa.com", devolucion: "2026-11-20", estado: "devuelto" },
    ]);
  });

  it("responde 404 «No existe el equipo» a IT si el equipo no existe", async () => {
    const app = await servidor();
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos/no-existe/historial", headers: CABECERAS_IT });
    expect(respuesta.statusCode).toBe(404);
    expect(cuerpoDe(respuesta)).toEqual({ error: "No existe el equipo" });
  });

  it("responde 403 con «Solo IT puede hacer esto.» a una cuenta que no está en CORREOS_IT", async () => {
    const app = await servidor(await almacenConHistorial());
    const respuesta = await app.inject({
      method: "GET",
      url: "/api/equipos/eq-1/historial",
      headers: { authorization: "Bearer token-de-ana" },
    });
    expect(respuesta.statusCode).toBe(403);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("responde 401 «Inicia sesión con Google.» sin token de identidad", async () => {
    const app = await servidor(await almacenConHistorial());
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos/eq-1/historial" });
    expect(respuesta.statusCode).toBe(401);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Inicia sesión con Google." });
  });
});
