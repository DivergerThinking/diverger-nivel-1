import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearServidor } from "../../app/server.js";
import type { Persona } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasEquipos } from "../equipos/index.js";
import { hoyEnMadrid, type PrestamoActivo } from "./prestamos.js";
import { rutas } from "./rutas.js";

// Criterios de HU-ACC-02 sobre las rutas reales del contexto: solo IT pasa la guardia; los demás reciben 403.
const IT: Persona = { email: "IT@Empresa.com", nombre: "IT" };
const EMPLEADO: Persona = { email: "luis.garcia@empresa.com", nombre: "Luis" };
const PERSONAS: Record<string, Persona> = { "token-it": IT, "token-luis": EMPLEADO };
const verificarToken = (token: string) => Promise.resolve(PERSONAS[token] ?? null);
const SOLO_IT = { error: "Solo IT puede hacer esto." };

let almacen: Almacen;
let app: FastifyInstance;

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
  almacen = almacenEnMemoria();
  app = await crearServidor({ googleClientId: "cliente", verificarToken, almacen, contextos: [rutasEquipos, rutas] });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

const con = (token: string) => ({ authorization: `Bearer ${token}` });

async function darDeAlta(nombre: string): Promise<string> {
  const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: con("token-it"), payload: { nombre } });
  return respuesta.json<{ id: string }>().id;
}

async function prestar(id: string, prestamo: PrestamoActivo): Promise<void> {
  await almacen.guardar("prestamos_prestamosActivos", id, prestamo);
}

describe("GET /api/prestamos/vencidos", () => {
  it("lista los préstamos vencidos a IT, del más antiguo al más reciente", async () => {
    const monitor = await darDeAlta("Monitor 03");
    const proyector = await darDeAlta("Proyector 02");
    const portatil = await darDeAlta("Portátil 07");
    await prestar(monitor, { estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" });
    await prestar(proyector, { estado: "prestado", persona: "eva.ruiz@empresa.com", devolucion: "2020-11-15" });
    await prestar(portatil, { estado: "prestado", persona: "luis.garcia@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: con("token-it") });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: proyector, nombre: "Proyector 02", persona: "eva.ruiz@empresa.com", devolucion: "2020-11-15" },
      { id: monitor, nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" },
    ]);
  });

  it("responde 200 con una lista vacía si no hay préstamos vencidos", async () => {
    const respuesta = await app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: con("token-it") });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("no incluye un préstamo que vence hoy ni una reserva con la fecha pasada (criterio 2)", async () => {
    // Con la fecha de hoy en Madrid, el préstamo no ha vencido aún; una reserva no es un préstamo prestado.
    const hoy = hoyEnMadrid();
    const portatil = await darDeAlta("Portátil 07");
    const reservado = await darDeAlta("Portátil 08");
    await prestar(portatil, { estado: "prestado", persona: "luis.garcia@empresa.com", devolucion: hoy });
    await prestar(reservado, { estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" });
    const respuesta = await app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: con("token-it") });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("responde 403 con el mensaje de la API a quien no es de IT", async () => {
    const respuesta = await app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: con("token-luis") });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual(SOLO_IT);
  });
});

describe("operaciones de IT de préstamos: 403 a un empleado y el equipo no cambia", () => {
  it("entregar un equipo reservado (criterio 3)", async () => {
    const id = await darDeAlta("Portátil 07");
    await prestar(id, { estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: con("token-luis") });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual(SOLO_IT);
    expect(await almacen.obtener<PrestamoActivo>("prestamos_prestamosActivos", id)).toMatchObject({ estado: "reservado" });
  });

  it("prestar en el mostrador (criterio 4)", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await app.inject({
      method: "POST",
      url: `/api/equipos/${id}/prestamo`,
      headers: con("token-luis"),
      payload: { persona: "luis.garcia@empresa.com", devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual(SOLO_IT);
    expect(await almacen.obtener("prestamos_prestamosActivos", id)).toBeUndefined();
  });

  it("apuntar la devolución (criterio 5)", async () => {
    const id = await darDeAlta("Portátil 07");
    await prestar(id, { estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: con("token-luis") });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual(SOLO_IT);
    expect(await almacen.obtener<PrestamoActivo>("prestamos_prestamosActivos", id)).toMatchObject({ estado: "prestado" });
  });

  it("ver los préstamos vencidos (criterio 6)", async () => {
    const respuesta = await app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: con("token-luis") });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual(SOLO_IT);
  });

  it("ver el historial de un equipo (criterio 7)", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await app.inject({ method: "GET", url: `/api/equipos/${id}/historial`, headers: con("token-luis") });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual(SOLO_IT);
  });

  it("sin token, 401 antes que la comprobación de IT", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion` });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("operaciones de IT de préstamos: IT pasa la guardia", () => {
  it("una cuenta de IT pasa la guardia del historial y ve un equipo sin préstamos como una lista vacía", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await app.inject({ method: "GET", url: `/api/equipos/${id}/historial`, headers: con("token-it") });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });
});
