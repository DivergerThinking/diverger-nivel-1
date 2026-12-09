import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { DevolverEquipo } from "./DevolverEquipo.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };
const PRESTADOS = [{ id: "pc-07", nombre: "Portátil 07" }];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** Elige el Portátil 07 en la lista de prestados y después pulsa «Apuntar devolución». */
async function apuntarDevolucionPortatil() {
  fireEvent.click(screen.getByRole("button", { name: /Equipo prestado/ }));
  fireEvent.click(await screen.findByRole("option", { name: "Portátil 07" }));
  fireEvent.click(screen.getByRole("button", { name: "Apuntar devolución" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla de apuntar la devolución de un equipo prestado", () => {
  it("apunta la devolución del equipo elegido con el token de la sesión, y enseña que vuelve a estar disponible", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta({ id: "pc-07", nombre: "Portátil 07", estado: "disponible" })));
    vi.stubGlobal("fetch", fetch);
    const alDevolver = vi.fn();
    render(<DevolverEquipo sesion={SESION} prestados={PRESTADOS} alDevolver={alDevolver} />);
    await apuntarDevolucionPortatil();
    expect(await screen.findByText("Devolución apuntada: Portátil 07 vuelve a estar disponible.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/devolucion", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it" },
    });
    expect(alDevolver).toHaveBeenCalledTimes(1);
  });

  it("enseña el mensaje de error de la API tal cual y no recarga la lista", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "El equipo no está prestado" }, 409)));
    const alDevolver = vi.fn();
    render(<DevolverEquipo sesion={SESION} prestados={PRESTADOS} alDevolver={alDevolver} />);
    await apuntarDevolucionPortatil();
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está prestado");
    expect(alDevolver).not.toHaveBeenCalled();
  });
});
