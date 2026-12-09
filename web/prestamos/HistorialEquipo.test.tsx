import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { HistorialEquipo } from "./HistorialEquipo.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla del historial de un equipo", () => {
  it("enseña los préstamos del equipo elegido, del más reciente al más antiguo, con el token de la sesión", async () => {
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(
        ruta === "/api/equipos"
          ? respuesta([{ id: "po-07", nombre: "Portátil 07" }])
          : respuesta([
              { persona: "luis.garcia@empresa.com", devolucion: "2099-12-01", estado: "reservado" },
              { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "devuelto" },
            ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<HistorialEquipo sesion={SESION} />);
    fireEvent.click(await screen.findByRole("button", { name: /Equipo/ }));
    fireEvent.click(await screen.findByRole("option", { name: "Portátil 07" }));
    fireEvent.click(screen.getByRole("button", { name: "Ver historial" }));

    expect(await screen.findByText("luis.garcia@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-12-01")).toBeTruthy();
    expect(screen.getByText("Reservado")).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-11-20")).toBeTruthy();
    expect(screen.getByText("Devuelto")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/po-07/historial", {
      method: "GET",
      headers: { authorization: "Bearer token-de-it" },
    });
  });

  it("enseña que el equipo no tiene préstamos cuando el historial llega vacío", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((ruta: string) =>
        Promise.resolve(ruta === "/api/equipos" ? respuesta([{ id: "po-07", nombre: "Portátil 07" }]) : respuesta([])),
      ),
    );
    render(<HistorialEquipo sesion={SESION} />);
    fireEvent.click(await screen.findByRole("button", { name: /Equipo/ }));
    fireEvent.click(await screen.findByRole("option", { name: "Portátil 07" }));
    fireEvent.click(screen.getByRole("button", { name: "Ver historial" }));
    expect(await screen.findByText("Este equipo no tiene préstamos.")).toBeTruthy();
  });

  it("enseña el mensaje de error de la API tal cual", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((ruta: string) =>
        Promise.resolve(
          ruta === "/api/equipos"
            ? respuesta([{ id: "po-07", nombre: "Portátil 07" }])
            : respuesta({ error: "No existe el equipo" }, 404),
        ),
      ),
    );
    render(<HistorialEquipo sesion={SESION} />);
    fireEvent.click(await screen.findByRole("button", { name: /Equipo/ }));
    fireEvent.click(await screen.findByRole("option", { name: "Portátil 07" }));
    fireEvent.click(screen.getByRole("button", { name: "Ver historial" }));
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
  });
});
