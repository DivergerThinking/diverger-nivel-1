import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { ListaDeEquipos } from "./ListaDeEquipos.js";

const SESION: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("enseña cada equipo con su estado, persona y devolución, con el token de la sesión", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "eq-1", nombre: "Portátil 07", estado: "disponible" },
          { id: "eq-2", nombre: "Monitor 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<ListaDeEquipos sesion={SESION} />);
    expect(await screen.findByRole("grid", { name: "Equipos de la oficina" })).toBeTruthy();
    expect(screen.getByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("disponible")).toBeTruthy();
    expect(screen.getByText("Monitor 02")).toBeTruthy();
    expect(screen.getByText("prestado")).toBeTruthy();
    expect(screen.getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-11-20")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "GET",
      headers: { authorization: "Bearer token-de-ana" },
    });
  });

  it("enseña el mensaje de error de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<ListaDeEquipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
    expect(screen.queryByRole("grid", { name: "Equipos de la oficina" })).toBeNull();
  });
});
