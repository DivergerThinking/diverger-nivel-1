import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-luis", persona: { email: "luis.gomez@empresa.com", nombre: "Luis" } };
const PORTATIL = "6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
const MONITOR = "0b6f2c1e-3d4a-4b5c-9d8e-7f6a5b4c3d2e";

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("pide la lista con el token de la sesión y enseña «Portátil 07» disponible", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([{ id: PORTATIL, nombre: "Portátil 07", estado: "disponible" }])));
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    const fila = (await within(tabla).findByText("Portátil 07")).closest("[role=row]");
    expect(fila?.textContent).toContain("disponible");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-luis" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("HU-ACC-01: enseña el correo con el que la persona ha entrado, «luis.gomez@empresa.com»", () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Equipos sesion={SESION} />);
    expect(screen.getByText("Has entrado como luis.gomez@empresa.com.")).toBeTruthy();
  });

  it("de un equipo reservado enseña la persona y la devolución", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        respuesta([
          { id: MONITOR, nombre: "Monitor 12", estado: "disponible" },
          { id: PORTATIL, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    render(<Equipos sesion={SESION} />);
    const fila = (await screen.findByText("Portátil 07")).closest("[role=row]");
    expect(fila?.textContent).toContain("reservado");
    expect(fila?.textContent).toContain("ana.perez@empresa.com");
    expect(fila?.textContent).toContain("2099-11-20");
  });

  it("sin equipos lo dice, con la marca de la operación", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Equipos sesion={SESION} />);
    const vacia = await screen.findByText("No hay equipos dados de alta.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("lleva la marca del contrato de pantallas en la tabla de los equipos", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([{ id: PORTATIL, nombre: "Portátil 07", estado: "disponible" }])));
    render(<Equipos sesion={SESION} />);
    await screen.findByText("Portátil 07");
    expect(screen.getByRole("grid", { name: "Equipos" }).getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("sin sesión válida enseña el mensaje de la API tal cual y ningún equipo", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
    await waitFor(() => {
      expect(screen.queryByText("Portátil 07")).toBeNull();
    });
  });
});

describe("pantallas del contexto prestamos", () => {
  it("la de los equipos la ve cualquier persona con la sesión iniciada", () => {
    const pantalla = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(pantalla).toBeDefined();
    expect(pantalla?.visible).toBeUndefined();
  });
});
