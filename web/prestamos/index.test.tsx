import { afterEach, describe, expect, it, vi } from "vitest";
import type { Sesion } from "../pantallas.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-luis", persona: { email: "luis.garcia@empresa.com", nombre: "Luis" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("pantallas de préstamos", () => {
  it("la pantalla de equipos la ve cualquiera con la sesión iniciada", () => {
    const equipos = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(equipos?.titulo).toBe("Equipos");
    expect(equipos?.visible).toBeUndefined();
  });

  it("la gestión de IT solo se enseña a quien puede leer los préstamos vencidos (solo IT)", async () => {
    const gestion = pantallas.find((p) => p.id === "prestamos-gestion");
    if (!gestion?.visible) throw new Error("La gestión de IT no tiene su comprobación de visibilidad.");
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await gestion.visible(SESION)).toBe(false);
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([], 200)));
    expect(await gestion.visible(SESION)).toBe(true);
  });

  it("la pantalla de vencidos solo se enseña a quien puede leerlos (solo IT)", async () => {
    const vencidos = pantallas.find((p) => p.id === "prestamos-vencidos");
    if (!vencidos?.visible) throw new Error("Los vencidos no tienen su comprobación de visibilidad.");
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await vencidos.visible(SESION)).toBe(false);
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([], 200)));
    expect(await vencidos.visible(SESION)).toBe(true);
  });

  it("el historial de un equipo solo se enseña a quien puede leer los préstamos vencidos (solo IT)", async () => {
    const historial = pantallas.find((p) => p.id === "prestamos-historial");
    if (!historial?.visible) throw new Error("El historial no tiene su comprobación de visibilidad.");
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await historial.visible(SESION)).toBe(false);
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([], 200)));
    expect(await historial.visible(SESION)).toBe(true);
  });
});
