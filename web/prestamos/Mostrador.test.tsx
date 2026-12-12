import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Mostrador } from "./Mostrador.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-inventario", persona: { email: "inventario@empresa.com", nombre: "Inventario" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Mostrador de IT", () => {
  it("enseña los préstamos vencidos, pedidos con el token de la sesión", async () => {
    const vencidos = [{ id: "eq-2", nombre: "Proyector 02", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" }];
    const fetch = vi.fn(() => Promise.resolve(respuesta(vencidos)));
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION} />);
    expect(await screen.findByText("Proyector 02")).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2020-11-20")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-inventario" } });
  });

  it("lleva la marca de la operación, también con la lista vacía", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    const { container } = render(<Mostrador sesion={SESION} />);
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
    expect(container.querySelector('[data-operacion="prestamos.listarVencidos"]')).toBeTruthy();
  });

  it("a una cuenta que no es de IT le enseña el 403 de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Mostrador sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByText("No hay préstamos vencidos.")).toBeNull();
  });
});

describe("pantalla del mostrador en el contexto prestamos", () => {
  const mostrador = pantallas.find((p) => p.id === "prestamos-mostrador");

  it("la ve quien puede ver los vencidos (IT)", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(mostrador?.Componente).toBe(Mostrador);
    expect(await mostrador?.visible?.(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-inventario" } });
  });

  it("no la ve una cuenta que no es de IT (403)", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await mostrador?.visible?.(SESION)).toBe(false);
  });
});
