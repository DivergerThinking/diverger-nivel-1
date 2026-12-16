import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Vencidos } from "./Vencidos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-marta", persona: { email: "marta.ruiz@empresa.com", nombre: "Marta" } };

const MONITOR = { id: "0b6f2c1e-3d4a-4b5c-9d8e-7f6a5b4c3d2e", nombre: "Monitor 12", persona: "luis.gomez@empresa.com", devolucion: "2020-01-10" };
const PORTATIL = { id: "6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f", nombre: "Portátil 07", persona: "ana.perez@empresa.com", devolucion: "2020-03-15" };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos (HU-SEG-01)", () => {
  it("los pide con el token de la sesión y enseña «Monitor 12» antes que «Portátil 07», con su persona y devolución", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([MONITOR, PORTATIL])));
    vi.stubGlobal("fetch", fetch);
    render(<Vencidos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    const monitor = (await within(tabla).findByText("Monitor 12")).closest("[role=row]");
    const portatil = (await within(tabla).findByText("Portátil 07")).closest("[role=row]");
    expect(monitor?.textContent).toContain("luis.gomez@empresa.com");
    expect(monitor?.textContent).toContain("2020-01-10");
    expect(portatil?.textContent).toContain("ana.perez@empresa.com");
    expect(portatil?.textContent).toContain("2020-03-15");
    const filas = within(tabla).getAllByRole("row").map((fila) => fila.textContent);
    expect(filas.findIndex((t) => t.includes("Monitor 12"))).toBeLessThan(filas.findIndex((t) => t.includes("Portátil 07")));
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-marta" } });
  });

  it("sin préstamos vencidos lo dice, con la marca de la operación", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Vencidos sesion={SESION} />);
    expect((await screen.findByText("No hay préstamos vencidos.")).getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("a quien no es de IT le enseña el mensaje de la API tal cual y ningún préstamo", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Vencidos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("grid")).toBeNull();
  });
});

describe("pantalla Préstamos vencidos en el menú", () => {
  const visible = pantallas.find((p) => p.id === "prestamos-vencidos")?.visible;

  it("está en las pantallas del contexto y solo la ve quien puede ver los préstamos vencidos", async () => {
    expect(visible).toBeDefined();
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(await visible?.(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-marta" } });
  });

  it("quien no es de IT, que recibe 403, no la ve", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await visible?.(SESION)).toBe(false);
  });
});
