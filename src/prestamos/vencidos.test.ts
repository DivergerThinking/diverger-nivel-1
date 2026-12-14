import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas } from "./index.js";
import { prestarEquipo } from "./mostrador.js";
import { solicitarEquipo } from "./solicitudes.js";
import { listarVencidos } from "./vencidos.js";

const ANA = "ana.perez@empresa.com";
const LUIS = "luis.gomez@empresa.com";
const IT = "it@empresa.com";
// Un reloj fijo: hoy es el 2026-12-14 en Madrid.
const AHORA = new Date("2026-12-14T10:00:00Z");

let almacen: Almacen;
beforeEach(async () => {
  almacen = almacenEnMemoria();
  // Los equipos del inventario se guardan como los guarda el contexto de equipos.
  await almacen.guardar("equipos", "e1", { id: "e1", nombre: "Portátil 07" });
  await almacen.guardar("equipos", "e2", { id: "e2", nombre: "Proyector 01" });
  await almacen.guardar("equipos", "e3", { id: "e3", nombre: "Monitor 02" });
});

describe("listarVencidos", () => {
  it("enseña los prestados con la devolución anterior a hoy en Madrid, del más antiguo al más reciente", async () => {
    await prestarEquipo(almacen, "e1", ANA, "2026-12-10", AHORA);
    await prestarEquipo(almacen, "e2", LUIS, "2026-12-01", AHORA);
    expect(await listarVencidos(almacen, AHORA)).toEqual([
      { id: "e2", nombre: "Proyector 01", persona: LUIS, devolucion: "2026-12-01" },
      { id: "e1", nombre: "Portátil 07", persona: ANA, devolucion: "2026-12-10" },
    ]);
  });

  it("no enseña el prestado hasta hoy ni los reservados", async () => {
    await prestarEquipo(almacen, "e3", ANA, "2026-12-14", AHORA);
    await solicitarEquipo(almacen, "e1", LUIS, "2026-12-14", AHORA);
    expect(await listarVencidos(almacen, AHORA)).toEqual([]);
  });

  it("hoy es el día en Madrid: a las 23:30 UTC del 13 ya es el 14 en Madrid", async () => {
    await prestarEquipo(almacen, "e1", ANA, "2026-12-13", AHORA);
    expect(await listarVencidos(almacen, new Date("2026-12-13T23:30:00Z"))).toHaveLength(1);
  });
});

describe("GET /api/prestamos/vencidos", () => {
  beforeEach(() => {
    vi.stubEnv("CORREOS_IT", IT);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  async function servidor(email: string | null): Promise<FastifyInstance> {
    const app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      request.persona = email ? { email, nombre: email } : null;
      hecho();
    });
    await app.register(rutas, { almacen });
    return app;
  }

  it("IT recibe 200 con la lista", async () => {
    const app = await servidor(IT);
    const respuesta = await app.inject({ method: "GET", url: "/api/prestamos/vencidos" });
    expect(respuesta.statusCode).toBe(200);
    expect(Array.isArray(respuesta.json())).toBe(true);
    await app.close();
  });

  it("quien no es de IT recibe 403 «Solo IT puede hacer esto.»", async () => {
    const app = await servidor(ANA);
    const respuesta = await app.inject({ method: "GET", url: "/api/prestamos/vencidos" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    await app.close();
  });
});
