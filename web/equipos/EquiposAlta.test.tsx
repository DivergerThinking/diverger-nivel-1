import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { EquiposAlta } from "./EquiposAlta.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Alta de equipos", () => {
  it("da de alta el equipo con el token de la sesión y enseña el equipo creado", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta({ id: "eq-1", nombre: "Monitor 02", estado: "disponible" }, 201)));
    vi.stubGlobal("fetch", fetch);
    render(<EquiposAlta sesion={SESION} />);
    fireEvent.change(screen.getByLabelText(/Nombre del equipo/), { target: { value: "Monitor 02" } });
    fireEvent.click(screen.getByRole("button", { name: "Dar de alta" }));
    expect(await screen.findByText("Equipo «Monitor 02» dado de alta con el id eq-1 y el estado «disponible».")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Monitor 02" }),
    });
  });

  it("enseña el mensaje de error de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Ya hay un equipo con ese nombre" }, 409)));
    render(<EquiposAlta sesion={SESION} />);
    fireEvent.change(screen.getByLabelText(/Nombre del equipo/), { target: { value: "Monitor 02" } });
    fireEvent.click(screen.getByRole("button", { name: "Dar de alta" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Ya hay un equipo con ese nombre");
  });

  it("muestra el 403 de quien no es de IT con el mensaje de la API", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<EquiposAlta sesion={SESION} />);
    fireEvent.change(screen.getByLabelText(/Nombre del equipo/), { target: { value: "Portátil 07" } });
    fireEvent.click(screen.getByRole("button", { name: "Dar de alta" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });
});
