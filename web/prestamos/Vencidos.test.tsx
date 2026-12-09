import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Vencidos } from "./Vencidos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@example.com", nombre: "IT" } };

const VENCIDOS = [
  { id: "e2", nombre: "Monitor 03", persona: "luis@example.com", devolucion: "2020-11-30" },
  { id: "e1", nombre: "Portátil 07", persona: "ana.perez@empresa.com", devolucion: "2020-12-05" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos", () => {
  it("enseña los vencidos en el orden de la API, pedidos con el token de la sesión", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta(VENCIDOS)));
    vi.stubGlobal("fetch", fetch);
    render(<Vencidos sesion={SESION} />);
    expect(await screen.findByText("Monitor 03")).toBeTruthy();
    expect(screen.getByText("luis@example.com")).toBeTruthy();
    expect(screen.getByText("2020-11-30")).toBeTruthy();
    expect(screen.getByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2020-12-05")).toBeTruthy();
    const filas = screen.getAllByRole("row").map((fila) => fila.textContent);
    expect(filas.findIndex((f) => f.includes("Monitor 03"))).toBeLessThan(filas.findIndex((f) => f.includes("Portátil 07")));
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin vencidos lo dice", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Vencidos sesion={SESION} />);
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
  });

  it.each([
    [403, "Solo IT puede hacer esto."],
    [401, "Inicia sesión con Google."],
  ])("con un %i enseña «%s» tal cual", async (status, mensaje) => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: mensaje }, status)));
    render(<Vencidos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });
});

describe("pantallas de prestamos", () => {
  it("la de vencidos está en la lista y solo la ve quien puede ver los vencidos (IT)", async () => {
    const vencidos = pantallas.find((p) => p.id === "prestamos-vencidos");
    expect(vencidos?.visible).toBeDefined();
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await vencidos?.visible?.(SESION)).toBe(false);
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    expect(await vencidos?.visible?.(SESION)).toBe(true);
  });
});
