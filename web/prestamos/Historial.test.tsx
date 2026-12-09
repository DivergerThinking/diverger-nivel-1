import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Historial } from "./Historial.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@example.com", nombre: "IT" } };

const EQUIPOS = [
  { id: "e1", nombre: "Portátil 07", estado: "prestado" },
  { id: "e2", nombre: "Monitor 03", estado: "disponible" },
];

const LINEAS = [
  { persona: "ana.perez@empresa.com", devolucion: "2099-12-20", estado: "prestado" },
  { persona: "luis.gomez@empresa.com", devolucion: "2020-11-10", estado: "devuelto" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Historial de un equipo", () => {
  it("al elegir un equipo enseña su historial en el orden de la API, pedido con el token de la sesión", async () => {
    const fetch = vi.fn((ruta: string) => Promise.resolve(respuesta(ruta === "/api/equipos" ? EQUIPOS : LINEAS)));
    vi.stubGlobal("fetch", fetch);
    render(<Historial sesion={SESION} />);
    fireEvent.click(await screen.findByRole("button", { name: "Ver historial de Portátil 07" }));
    expect(await screen.findByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-12-20")).toBeTruthy();
    expect(screen.getByText("prestado")).toBeTruthy();
    expect(screen.getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2020-11-10")).toBeTruthy();
    expect(screen.getByText("devuelto")).toBeTruthy();
    const filas = screen.getAllByRole("row").map((fila) => fila.textContent);
    expect(filas.findIndex((f) => f.includes("ana.perez"))).toBeLessThan(filas.findIndex((f) => f.includes("luis.gomez")));
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/historial", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("un equipo sin préstamos lo dice", async () => {
    vi.stubGlobal("fetch", (ruta: string) => Promise.resolve(respuesta(ruta === "/api/equipos" ? EQUIPOS : [])));
    render(<Historial sesion={SESION} />);
    fireEvent.click(await screen.findByRole("button", { name: "Ver historial de Monitor 03" }));
    expect(await screen.findByText("Este equipo no tiene préstamos.")).toBeTruthy();
  });

  it("si el equipo no existe enseña «No existe el equipo» tal cual", async () => {
    vi.stubGlobal("fetch", (ruta: string) =>
      Promise.resolve(ruta === "/api/equipos" ? respuesta(EQUIPOS) : respuesta({ error: "No existe el equipo" }, 404)),
    );
    render(<Historial sesion={SESION} />);
    fireEvent.click(await screen.findByRole("button", { name: "Ver historial de Portátil 07" }));
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
  });

  it("si la lista de equipos falla enseña el mensaje de la API", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Historial sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });

  it("si el historial responde 403 enseña «Solo IT puede hacer esto.»", async () => {
    vi.stubGlobal("fetch", (ruta: string) =>
      Promise.resolve(ruta === "/api/equipos" ? respuesta(EQUIPOS) : respuesta({ error: "Solo IT puede hacer esto." }, 403)),
    );
    render(<Historial sesion={SESION} />);
    fireEvent.click(await screen.findByRole("button", { name: "Ver historial de Portátil 07" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });
});

describe("pantallas de prestamos: historial", () => {
  it("está en la lista y solo la ve IT", async () => {
    const historial = pantallas.find((p) => p.id === "prestamos-historial");
    expect(historial?.visible).toBeDefined();
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await historial?.visible?.(SESION)).toBe(false);
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    expect(await historial?.visible?.(SESION)).toBe(true);
  });
});
