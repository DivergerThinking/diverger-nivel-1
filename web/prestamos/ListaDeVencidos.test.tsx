import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { ListaDeVencidos } from "./ListaDeVencidos.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const VENCIDOS = [
  { id: "eq-2", nombre: "Portátil 07", persona: "ana.perez@empresa.com", devolucion: "2026-11-20" },
  { id: "eq-1", nombre: "Monitor 02", persona: "luis.gomez@empresa.com", devolucion: "2026-12-01" },
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos", () => {
  it("enseña los vencidos en el orden que da la API, con su persona y su devolución, y lee con el token de la sesión", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta(VENCIDOS)));
    vi.stubGlobal("fetch", fetch);
    render(<ListaDeVencidos sesion={SESION} />);
    expect(await screen.findByText("Portátil 07")).toBeTruthy();
    const primero = screen.getByText("Portátil 07");
    const segundo = screen.getByText("Monitor 02");
    expect(primero.compareDocumentPosition(segundo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("grid", { name: "Préstamos vencidos" })).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2026-11-20")).toBeTruthy();
    expect(screen.getByText("2026-12-01")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", {
      method: "GET",
      headers: { authorization: "Bearer token-de-it" },
    });
  });

  it("enseña que no hay préstamos vencidos cuando la lista llega vacía", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<ListaDeVencidos sesion={SESION} />);
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
  });

  it("enseña tal cual el mensaje de error de la API si no se puede leer la lista", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<ListaDeVencidos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("grid", { name: "Préstamos vencidos" })).toBeNull();
  });
});
