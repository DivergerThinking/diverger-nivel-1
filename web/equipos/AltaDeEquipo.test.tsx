import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { AltaDeEquipo } from "./AltaDeEquipo.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function escribirYEnviar(nombre: string) {
  fireEvent.change(screen.getByLabelText("Nombre del equipo"), { target: { value: nombre } });
  fireEvent.click(screen.getByRole("button", { name: "Dar de alta" }));
}

describe("pantalla AltaDeEquipo", () => {
  it("da de alta el equipo con el token de la sesión y enseña su nombre y su estado", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta({ id: "e1", nombre: "Portátil 07", estado: "disponible" }, 201)));
    vi.stubGlobal("fetch", fetch);
    render(<AltaDeEquipo sesion={SESION} />);
    escribirYEnviar("Portátil 07");
    const aviso = await screen.findByRole("status");
    expect(aviso.textContent).toContain("Portátil 07");
    expect(aviso.textContent).toContain("disponible");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Portátil 07" }),
    });
  });

  it.each([
    [400, "Falta el nombre del equipo"],
    [409, "Ya hay un equipo con ese nombre"],
    [403, "Solo IT puede hacer esto."],
  ])("enseña el mensaje de la API tal cual con un %i", async (status, mensaje) => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: mensaje }, status)));
    render(<AltaDeEquipo sesion={SESION} />);
    escribirYEnviar("Portátil 07");
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe(mensaje);
    });
  });
});

describe("pantallas del contexto equipos", () => {
  it("lista la pantalla de alta, solo para quien puede ver los préstamos vencidos", async () => {
    expect(pantallas.map((p) => p.id)).toEqual(["equipos-alta"]);
    const visible = pantallas[0]?.visible;
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await visible?.(SESION)).toBe(false);
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    expect(await visible?.(SESION)).toBe(true);
  });
});
