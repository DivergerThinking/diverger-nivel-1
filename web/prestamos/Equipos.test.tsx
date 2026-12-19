import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const EQUIPOS = [
  { id: "eq-1", nombre: "Portátil 07", estado: "disponible" },
  { id: "eq-2", nombre: "Proyector 01", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos (HU-ACC-01)", () => {
  it("pide GET /api/equipos con el token de la sesión y enseña cada equipo con su estado, persona y devolución", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta(EQUIPOS)));
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={ANA} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("disponible")).toBeTruthy();
    expect(within(tabla).getByText("Proyector 01")).toBeTruthy();
    expect(within(tabla).getByText("prestado")).toBeTruthy();
    expect(within(tabla).getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2099-11-20")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("sin equipos lo dice, con la marca de su operación", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(respuesta([]))));
    render(<Equipos sesion={ANA} />);
    const vacia = await screen.findByText("No hay equipos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("enseña tal cual el 401 de la API «Inicia sesión con Google.» y ningún equipo", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401))));
    render(<Equipos sesion={ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
    expect(screen.queryByRole("grid")).toBeNull();
  });
});

describe("visibilidad de prestamos-equipos", () => {
  it("la ve cualquier persona con la sesión iniciada", () => {
    const equipos = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(equipos?.titulo).toBe("Equipos");
    expect(equipos?.visible).toBeUndefined();
  });
});
