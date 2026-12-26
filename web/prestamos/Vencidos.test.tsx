import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Vencidos } from "./Vencidos.js";
import { pantallas } from "./index.js";

const IT: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };
const LUIS: Sesion = { token: "token-de-luis", persona: { email: "luis.gomez@empresa.com", nombre: "Luis Gómez" } };

// Como los responde la API: del más antiguo al más reciente.
const VENCIDOS = [
  { id: "eq-7", nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2020-11-10" },
  { id: "eq-3", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos", () => {
  it("al abrirla lee los vencidos con el token de la sesión y los enseña en orden, con el equipo, la persona y la devolución (HU-CON-01, criterio 1)", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta(VENCIDOS)));
    vi.stubGlobal("fetch", fetch);
    render(<Vencidos sesion={IT} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    const portatil = (await within(tabla).findByText("Portátil 07")).closest('[role="row"]');
    const monitor = within(tabla).getByText("Monitor 03").closest('[role="row"]');
    expect(portatil?.textContent).toContain("luis.gomez@empresa.com");
    expect(portatil?.textContent).toContain("2020-11-10");
    expect(monitor?.textContent).toContain("ana.perez@empresa.com");
    expect(monitor?.textContent).toContain("2020-11-20");
    const filas = within(tabla).getAllByRole("row");
    expect(filas.indexOf(portatil as HTMLElement)).toBeLessThan(filas.indexOf(monitor as HTMLElement));
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin préstamos vencidos lo dice, con la marca de la operación", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Vencidos sesion={IT} />);
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("si la API falla enseña su mensaje tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Vencidos sesion={LUIS} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("la ve IT, porque GET /api/prestamos/vencidos le responde 200", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    const pantalla = pantallas.find((p) => p.id === "prestamos-vencidos");
    expect(pantalla?.visible).toBeDefined();
    expect(await pantalla?.visible?.(IT)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("no la ve un empleado que no es de IT, porque GET /api/prestamos/vencidos le responde 403", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    const pantalla = pantallas.find((p) => p.id === "prestamos-vencidos");
    expect(await pantalla?.visible?.(LUIS)).toBe(false);
  });
});
