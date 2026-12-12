import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("pide los equipos con el token de la sesión y enseña su estado, persona y devolución", async () => {
    const equipos = [
      { id: "eq-1", nombre: "Portátil 07", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
      { id: "eq-2", nombre: "Proyector 02", estado: "disponible" },
    ];
    const fetch = vi.fn(() => Promise.resolve(respuesta(equipos)));
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("prestado")).toBeTruthy();
    expect(screen.getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-11-20")).toBeTruthy();
    expect(screen.getByText("Proyector 02")).toBeTruthy();
    expect(screen.getByText("disponible")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("enseña el prestado con su persona y su devolución y el disponible sin persona ni devolución (HU-INV-02)", async () => {
    const equipos = [
      { id: "eq-1", nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
      { id: "eq-2", nombre: "Proyector 02", estado: "disponible" },
    ];
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta(equipos)));
    render(<Equipos sesion={SESION} />);
    await screen.findByText("Portátil 07");
    const filas = screen.getAllByRole("row");
    const portatil = filas.find((f) => f.textContent.includes("Portátil 07"));
    const proyector = filas.find((f) => f.textContent.includes("Proyector 02"));
    expect(portatil?.textContent).toBe("Portátil 07prestadoana.perez@empresa.com2099-11-20");
    expect(proyector?.textContent).toBe("Proyector 02disponible");
  });

  it("lleva la marca de la operación, también con la lista vacía", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    const { container } = render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("No hay equipos dados de alta.")).toBeTruthy();
    expect(container.querySelector('[data-operacion="prestamos.listarEquipos"]')).toBeTruthy();
  });

  it("sin sesión válida enseña el 401 de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pantallas del contexto prestamos", () => {
  it("la de equipos la ve cualquiera con la sesión iniciada", () => {
    const equipos = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(equipos?.Componente).toBe(Equipos);
    expect(equipos?.visible).toBeUndefined();
  });
});
