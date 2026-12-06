import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Historial } from "./Historial.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

const PORTATIL = { id: "eq-1", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
const MONITOR = { id: "eq-2", nombre: "Monitor 03", estado: "disponible" };

const HISTORIAL = [
  { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
  { persona: "luis.gomez@empresa.com", devolucion: "2020-11-10", estado: "devuelto" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La lista con el Portátil 07 y el Monitor 03 y, para el historial, la respuesta que se da. */
function api(historial: Response) {
  const fetch = vi.fn((ruta: string) => Promise.resolve(ruta === "/api/equipos" ? respuesta([PORTATIL, MONITOR]) : historial));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Historial de un equipo (HU-SEG-02)", () => {
  it("pide la lista de equipos con el token de la sesión y la enseña", async () => {
    const fetch = api(respuesta([]));
    render(<Historial sesion={SESION} />);
    expect(await screen.findByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("Monitor 03")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Ver el historial" })).toHaveLength(2);
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("al elegir un equipo pide su historial con el token y enseña sus préstamos en el orden de la API con persona, devolución y estado", async () => {
    const fetch = api(respuesta(HISTORIAL));
    render(<Historial sesion={SESION} />);
    await screen.findByText("Portátil 07");
    const [verPortatil] = screen.getAllByRole("button", { name: "Ver el historial" });
    if (!verPortatil) throw new Error("Falta el botón del Portátil 07");
    fireEvent.click(verPortatil);
    // React Aria dibuja la Tabla del kit como una rejilla (role="grid").
    const tabla = await screen.findByRole("grid", { name: "Historial de «Portátil 07»" });
    const filas = within(tabla).getAllByRole("row").map((fila) => fila.textContent);
    const ana = filas.findIndex((texto) => texto.includes("ana.perez@empresa.com") && texto.includes("reservado") && texto.includes("2099-11-20"));
    const luis = filas.findIndex((texto) => texto.includes("luis.gomez@empresa.com") && texto.includes("devuelto") && texto.includes("2020-11-10"));
    expect(ana).toBeGreaterThan(-1);
    expect(luis).toBeGreaterThan(ana);
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/historial", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("un equipo sin préstamos enseña que todavía no ha tenido ninguno", async () => {
    api(respuesta([]));
    render(<Historial sesion={SESION} />);
    await screen.findByText("Monitor 03");
    const [, verMonitor] = screen.getAllByRole("button", { name: "Ver el historial" });
    if (!verMonitor) throw new Error("Falta el botón del Monitor 03");
    fireEvent.click(verMonitor);
    expect(await screen.findByText("«Monitor 03» todavía no ha tenido préstamos.")).toBeTruthy();
  });

  it.each([
    [404, "No existe el equipo"],
    [403, "Solo IT puede hacer esto."],
  ])("con un %i enseña «%s» tal cual", async (status, mensaje) => {
    api(respuesta({ error: mensaje }, status));
    render(<Historial sesion={SESION} />);
    await screen.findByText("Portátil 07");
    const [verPortatil] = screen.getAllByRole("button", { name: "Ver el historial" });
    if (!verPortatil) throw new Error("Falta el botón del Portátil 07");
    fireEvent.click(verPortatil);
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });

  it("si la lista de equipos falla enseña el mensaje de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Historial sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });

  it("solo la ve quien puede llamar a GET /api/prestamos/vencidos", async () => {
    const pantalla = pantallas.find((p) => p.id === "prestamos-historial");
    expect(pantalla?.titulo).toBe("Historial de un equipo");
    const fetch = vi.fn(() => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    vi.stubGlobal("fetch", fetch);
    expect(await pantalla?.visible?.(SESION)).toBe(false);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    expect(await pantalla?.visible?.(SESION)).toBe(true);
  });
});
