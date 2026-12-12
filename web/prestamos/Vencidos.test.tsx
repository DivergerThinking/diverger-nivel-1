import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Vencidos } from "./Vencidos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-inventario", persona: { email: "inventario@empresa.com", nombre: "Inventario" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos (HU-SEG-01)", () => {
  it("enseña los vencidos en el orden de la API, del más antiguo al más reciente, pedidos con el token de la sesión", async () => {
    const vencidos = [
      { id: "eq-2", nombre: "Proyector 02", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" },
      { id: "eq-1", nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2020-11-25" },
    ];
    const fetch = vi.fn(() => Promise.resolve(respuesta(vencidos)));
    vi.stubGlobal("fetch", fetch);
    render(<Vencidos sesion={SESION} />);
    const tabla = within(await screen.findByRole("grid", { name: "Préstamos vencidos" }));
    const filas = tabla.getAllByRole("row").filter((f) => f.textContent.includes("@empresa.com"));
    expect(filas.map((f) => f.textContent)).toEqual([
      "Proyector 02ana.perez@empresa.com2020-11-20",
      "Portátil 07luis.gomez@empresa.com2020-11-25",
    ]);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-inventario" } });
  });

  it("lleva la marca de la operación en la tabla", async () => {
    const vencidos = [{ id: "eq-2", nombre: "Proyector 02", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" }];
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta(vencidos)));
    render(<Vencidos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(tabla.closest('[data-operacion="prestamos.listarVencidos"]')).toBeTruthy();
  });

  it("sin vencidos lo dice, también con la marca de la operación", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    const { container } = render(<Vencidos sesion={SESION} />);
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
    expect(container.querySelector('[data-operacion="prestamos.listarVencidos"]')).toBeTruthy();
  });

  it("a una cuenta que no es de IT le enseña el 403 de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Vencidos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByText("No hay préstamos vencidos.")).toBeNull();
  });
});

describe("pantalla de vencidos en el contexto prestamos", () => {
  const vencidos = pantallas.find((p) => p.id === "prestamos-vencidos");

  it("la ve quien puede ver los vencidos (IT)", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(vencidos?.Componente).toBe(Vencidos);
    expect(await vencidos?.visible?.(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-inventario" } });
  });

  it("no la ve una cuenta que no es de IT (403)", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await vencidos?.visible?.(SESION)).toBe(false);
  });
});
