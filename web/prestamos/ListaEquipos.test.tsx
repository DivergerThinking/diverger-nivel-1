import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { ListaEquipos } from "./ListaEquipos.js";

const SESION: Sesion = { token: "token-de-luis", persona: { email: "luis.garcia@empresa.com", nombre: "Luis" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla de equipos", () => {
  it("enseña cada equipo con su estado, y la persona y la devolución si está prestado", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
          { id: "pr-02", nombre: "Proyector 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<ListaEquipos sesion={SESION} />);
    expect(await screen.findByText("Proyector 02")).toBeTruthy();
    expect(screen.getByText("Disponible")).toBeTruthy();
    expect(screen.getByText("Prestado")).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-11-20")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "GET",
      headers: { authorization: "Bearer token-de-luis" },
    });
  });

  it("enseña el mensaje de error de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<ListaEquipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});
