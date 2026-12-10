import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { HistorialDeEquipo } from "./HistorialDeEquipo.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const EQUIPOS = [
  { id: "eq-1", nombre: "Portátil 07" },
  { id: "eq-2", nombre: "Monitor 02" },
];

const HISTORIAL = [
  { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
  { persona: "luis.gomez@empresa.com", devolucion: "2026-11-20", estado: "devuelto" },
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Historial de un equipo", () => {
  it("al elegir un equipo enseña su historial del más reciente al más antiguo, leyendo con el token de la sesión", async () => {
    const fetch = vi.fn((ruta: string) => Promise.resolve(respuesta(ruta.endsWith("/historial") ? HISTORIAL : EQUIPOS)));
    vi.stubGlobal("fetch", fetch);
    render(<HistorialDeEquipo sesion={SESION} />);
    expect(await screen.findByRole("grid", { name: "Equipos" })).toBeTruthy();
    fireEvent.click((await screen.findAllByRole("button", { name: "Ver historial" }))[0] as HTMLElement);
    expect(await screen.findByRole("grid", { name: "Historial de Portátil 07" })).toBeTruthy();
    const primero = screen.getByText("ana.perez@empresa.com");
    const segundo = screen.getByText("luis.gomez@empresa.com");
    expect(primero.compareDocumentPosition(segundo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText("2099-11-20")).toBeTruthy();
    expect(screen.getByText("reservado")).toBeTruthy();
    expect(screen.getByText("devuelto")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/historial", {
      method: "GET",
      headers: { authorization: "Bearer token-de-it" },
    });
  });

  it("enseña que el equipo no tiene préstamos cuando el historial llega vacío", async () => {
    vi.stubGlobal("fetch", (ruta: string) => Promise.resolve(respuesta(ruta.endsWith("/historial") ? [] : EQUIPOS)));
    render(<HistorialDeEquipo sesion={SESION} />);
    fireEvent.click((await screen.findAllByRole("button", { name: "Ver historial" }))[1] as HTMLElement);
    expect(await screen.findByText("Este equipo no tiene préstamos.")).toBeTruthy();
  });

  it("enseña tal cual el mensaje de error de la API si el equipo no existe", async () => {
    vi.stubGlobal("fetch", (ruta: string) =>
      Promise.resolve(ruta.endsWith("/historial") ? respuesta({ error: "No existe el equipo" }, 404) : respuesta(EQUIPOS)),
    );
    render(<HistorialDeEquipo sesion={SESION} />);
    await screen.findByRole("grid", { name: "Equipos" });
    fireEvent.click((await screen.findAllByRole("button", { name: "Ver historial" }))[0] as HTMLElement);
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
    expect(screen.queryByRole("grid", { name: "Historial de Portátil 07" })).toBeNull();
  });

  it("enseña tal cual el mensaje de error de la API si no se puede leer la lista de equipos", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<HistorialDeEquipo sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("grid", { name: "Equipos" })).toBeNull();
  });
});
