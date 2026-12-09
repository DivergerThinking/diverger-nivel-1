import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { AltaEquipo } from "./AltaEquipo.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla de alta de equipos", () => {
  it("da de alta el equipo con el token de la sesión y enseña su estado", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta({ id: "pc-07", nombre: "Portátil 07", estado: "disponible" }, 201)));
    vi.stubGlobal("fetch", fetch);
    render(<AltaEquipo sesion={SESION} />);
    fireEvent.change(screen.getByLabelText("Nombre del equipo"), { target: { value: "Portátil 07" } });
    fireEvent.click(screen.getByRole("button", { name: "Dar de alta" }));
    expect(await screen.findByText("Equipo dado de alta: Portátil 07, disponible.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Portátil 07" }),
    });
  });

  it("enseña el mensaje de error de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Ya hay un equipo con ese nombre" }, 409)));
    render(<AltaEquipo sesion={SESION} />);
    fireEvent.change(screen.getByLabelText("Nombre del equipo"), { target: { value: " portátil 07 " } });
    fireEvent.click(screen.getByRole("button", { name: "Dar de alta" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Ya hay un equipo con ese nombre");
  });
});
