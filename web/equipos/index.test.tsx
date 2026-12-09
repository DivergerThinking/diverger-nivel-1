import { afterEach, describe, expect, it, vi } from "vitest";
import type { Sesion } from "../pantallas.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-ana", persona: { email: "luis.garcia@empresa.com", nombre: "Luis" } };

function respuesta(cuerpo: unknown, status: number): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("pantallas de equipos", () => {
  const alta = pantallas.find((p) => p.id === "equipos-alta");

  it("la pantalla de alta solo se enseña a quien puede leer los préstamos vencidos (solo IT)", async () => {
    if (!alta?.visible) throw new Error("La pantalla de alta no tiene su comprobación de visibilidad.");
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await alta.visible(SESION)).toBe(false);
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([], 200)));
    expect(await alta.visible(SESION)).toBe(true);
  });
});
