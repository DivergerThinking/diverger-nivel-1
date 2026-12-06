import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Vencidos } from "./Vencidos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

const PROYECTOR = { id: "eq-2", nombre: "Proyector 02", persona: "ana.perez@empresa.com", devolucion: "2020-11-15" };
const MONITOR = { id: "eq-1", nombre: "Monitor 03", persona: "luis.gomez@empresa.com", devolucion: "2020-11-30" };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos (HU-SEG-01)", () => {
  it("pide los vencidos con el token de la sesión y los enseña en el orden de la API con equipo, persona y devolución", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([PROYECTOR, MONITOR])));
    vi.stubGlobal("fetch", fetch);
    render(<Vencidos sesion={SESION} />);
    expect(await screen.findByText("Proyector 02")).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2020-11-15")).toBeTruthy();
    expect(screen.getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2020-11-30")).toBeTruthy();
    const filas = screen.getAllByRole("row").map((fila) => fila.textContent);
    const proyector = filas.findIndex((texto) => texto.includes("Proyector 02"));
    const monitor = filas.findIndex((texto) => texto.includes("Monitor 03"));
    expect(proyector).toBeGreaterThan(-1);
    expect(monitor).toBeGreaterThan(proyector);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin préstamos vencidos enseña que no hay ninguno", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Vencidos sesion={SESION} />);
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
  });

  it("con un 403 enseña «Solo IT puede hacer esto.» tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Vencidos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  it("si la sesión no vale enseña el mensaje de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Vencidos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });

  it("solo la ve quien puede llamar a GET /api/prestamos/vencidos", async () => {
    const pantalla = pantallas.find((p) => p.id === "prestamos-vencidos");
    expect(pantalla?.titulo).toBe("Préstamos vencidos");
    const fetch = vi.fn(() => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    vi.stubGlobal("fetch", fetch);
    expect(await pantalla?.visible?.(SESION)).toBe(false);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    expect(await pantalla?.visible?.(SESION)).toBe(true);
  });
});
