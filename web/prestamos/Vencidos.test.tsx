import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Vencidos } from "./Vencidos.js";
import { pantallas } from "./index.js";

const SESION_IT: Sesion = { token: "token-de-it", persona: { email: "IT@Empresa.com", nombre: "IT" } };
const SESION_ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

// Como los da la API: del más antiguo al más reciente.
const VENCIDOS = [
  { id: "pc-07", nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" },
  { id: "mon-03", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" },
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos", () => {
  it("con el token de la sesión pide los vencidos y los enseña en el orden de la API con nombre, persona y devolución", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta(VENCIDOS)));
    vi.stubGlobal("fetch", fetch);
    render(<Vencidos sesion={SESION_IT} />);
    await screen.findByRole("rowheader", { name: "Portátil 07" });
    expect(screen.getAllByRole("rowheader").map((celda) => celda.textContent)).toEqual(["Portátil 07", "Monitor 03"]);
    const tabla = screen.getByRole("grid", { name: "Préstamos vencidos" });
    expect(tabla.textContent).toContain("luis.gomez@empresa.com");
    expect(tabla.textContent).toContain("2020-11-20");
    expect(tabla.textContent).toContain("ana.perez@empresa.com");
    expect(tabla.textContent).toContain("2020-12-01");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin vencidos dice «No hay préstamos vencidos.»", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Vencidos sesion={SESION_IT} />);
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
  });

  it("a quien no es de IT le enseña «Solo IT puede hacer esto.» tal cual y ninguna tabla", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Vencidos sesion={SESION_ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("sin sesión válida enseña «Inicia sesión con Google.» tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Vencidos sesion={SESION_ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pantalla de vencidos en el menú", () => {
  const vencidos = pantallas.find((p) => p.id === "prestamos-vencidos");

  it("la ve IT: GET /api/prestamos/vencidos responde bien", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(vencidos?.titulo).toBe("Préstamos vencidos");
    expect(await vencidos?.visible?.(SESION_IT)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("no la ve quien recibe 403 de GET /api/prestamos/vencidos", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await vencidos?.visible?.(SESION_ANA)).toBe(false);
  });
});
