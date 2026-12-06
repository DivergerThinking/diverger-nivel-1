import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { AltaEquipos } from "./AltaEquipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function darDeAlta(nombre: string): void {
  fireEvent.change(screen.getByLabelText("Nombre del equipo"), { target: { value: nombre } });
  fireEvent.click(screen.getByRole("button", { name: "Dar de alta" }));
}

describe("pantalla Alta de equipos", () => {
  it("da de alta el equipo con el token de la sesión y enseña id, nombre y estado", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta({ id: "e-1", nombre: "Portátil 08", estado: "disponible" }, 201)));
    vi.stubGlobal("fetch", fetch);
    render(<AltaEquipos sesion={SESION} />);
    darDeAlta("Portátil 08");
    expect(await screen.findByText(/Equipo dado de alta: Portátil 08/)).toBeTruthy();
    expect(screen.getByText(/e-1/)).toBeTruthy();
    expect(screen.getByText("disponible")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Portátil 08" }),
    });
  });

  it.each([
    [400, "Falta el nombre del equipo"],
    [409, "Ya hay un equipo con ese nombre"],
    [403, "Solo IT puede hacer esto."],
  ])("enseña tal cual el mensaje de error %i de la API", async (status, mensaje) => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: mensaje }, status)));
    render(<AltaEquipos sesion={SESION} />);
    darDeAlta("Portátil 07");
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });
});

describe("pantallas de equipos", () => {
  it("el alta solo la ve quien puede leer los vencidos, es decir, IT", async () => {
    const [alta] = pantallas;
    expect(alta?.id).toBe("equipos-alta");
    const fetch = vi.fn(() => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    vi.stubGlobal("fetch", fetch);
    expect(await alta?.visible?.(SESION)).toBe(false);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    expect(await alta?.visible?.(SESION)).toBe(true);
  });
});
