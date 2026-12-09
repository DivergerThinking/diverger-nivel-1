import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { GestionIT } from "./GestionIT.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla de gestión de IT", () => {
  it("enseña los equipos con su estado a IT", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(respuesta([{ id: "pc-07", nombre: "Portátil 07", estado: "disponible" }])),
    );
    vi.stubGlobal("fetch", fetch);
    render(<GestionIT sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos de la oficina" });
    expect(within(tabla).getByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("Gestión de IT")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "GET",
      headers: { authorization: "Bearer token-de-it" },
    });
  });

  it("ofrece prestar en el mostrador los equipos disponibles", async () => {
    const disponible = { id: "pc-07", nombre: "Portátil 07", estado: "disponible" };
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([disponible])));
    render(<GestionIT sesion={SESION} />);
    expect(await screen.findByRole("heading", { name: "Prestar un equipo en el mostrador" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Prestar" })).toBeTruthy();
  });

  it("ofrece entregar los equipos reservados, con el formulario de entrega", async () => {
    const reservado = { id: "pc-07", nombre: "Portátil 07", estado: "reservado", persona: "luis.garcia@empresa.com", devolucion: "2099-11-20" };
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([reservado])));
    render(<GestionIT sesion={SESION} />);
    expect(await screen.findByText("Entregar un equipo")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Entregar" })).toBeTruthy();
  });

  it("ofrece apuntar la devolución de los equipos prestados", async () => {
    const prestado = { id: "pc-07", nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([prestado])));
    render(<GestionIT sesion={SESION} />);
    expect(await screen.findByRole("heading", { name: "Apuntar una devolución" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Apuntar devolución" })).toBeTruthy();
  });

  it("enseña el mensaje de error de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<GestionIT sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});
