import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { AltaEquipos } from "./AltaEquipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@example.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function darDeAlta(nombre: string) {
  fireEvent.change(screen.getByLabelText("Nombre del equipo"), { target: { value: nombre } });
  fireEvent.click(screen.getByRole("button", { name: "Dar de alta" }));
}

describe("pantalla Alta de equipos", () => {
  it("da de alta el equipo con el token de la sesión y enseña su nombre y estado", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta({ id: "e1", nombre: "Portátil 07", estado: "disponible" }, 201)));
    vi.stubGlobal("fetch", fetch);
    render(<AltaEquipos sesion={SESION} />);
    darDeAlta("Portátil 07");
    expect(await screen.findByText("Portátil 07: disponible")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Portátil 07" }),
    });
  });

  it("enseña «Solo IT puede hacer esto.» tal cual cuando la API responde 403", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<AltaEquipos sesion={SESION} />);
    darDeAlta("Portátil 07");
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  it("enseña el mensaje de nombre repetido", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Ya hay un equipo con ese nombre" }, 409)));
    render(<AltaEquipos sesion={SESION} />);
    darDeAlta("Portátil 07");
    expect((await screen.findByRole("alert")).textContent).toBe("Ya hay un equipo con ese nombre");
  });
});

describe("pantallas de equipos", () => {
  it("la de alta solo es visible para quien puede leer los vencidos", async () => {
    const alta = pantallas.find((p) => p.id === "equipos-alta");
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await alta?.visible?.(SESION)).toBe(false);
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    expect(await alta?.visible?.(SESION)).toBe(true);
  });
});
