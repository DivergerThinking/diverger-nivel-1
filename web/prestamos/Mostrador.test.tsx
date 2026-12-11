import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Mostrador } from "./Mostrador.js";
import { pantallas } from "./index.js";

const SESION_IT: Sesion = { token: "token-de-it", persona: { email: "IT@Empresa.com", nombre: "IT" } };
const SESION_ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const EQUIPOS = [
  { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
  { id: "pro-02", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" },
  { id: "mon-03", nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
];
const VENCIDOS = [{ id: "pro-02", nombre: "Proyector 02", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" }];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Mostrador de IT", () => {
  it("con el token de la sesión pide los vencidos y los equipos, y enseña cada equipo con su estado, marcando los vencidos", async () => {
    const fetch = vi.fn((ruta: string) => Promise.resolve(respuesta(ruta === "/api/prestamos/vencidos" ? VENCIDOS : EQUIPOS)));
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION_IT} />);
    // La tabla del kit puede aparecer antes que sus filas: se espera a la primera.
    await screen.findByRole("rowheader", { name: "Portátil 07" });
    const tabla = screen.getByRole("grid", { name: "Equipos del mostrador" });
    expect(tabla.textContent).toContain("Portátil 07");
    expect(tabla.textContent).toContain("disponible");
    expect(tabla.textContent).toContain("prestado (vencido)");
    expect(tabla.textContent).toContain("luis.gomez@empresa.com");
    expect(tabla.textContent).toContain("2020-11-20");
    expect(tabla.textContent).toContain("Monitor 03");
    expect(tabla.textContent).toContain("2099-11-20");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("a quien no es de IT le enseña «Solo IT puede hacer esto.» tal cual y no le enseña los equipos", async () => {
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(ruta === "/api/prestamos/vencidos" ? respuesta({ error: "Solo IT puede hacer esto." }, 403) : respuesta(EQUIPOS)),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION_ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("grid")).toBeNull();
    expect(fetch).not.toHaveBeenCalledWith("/api/equipos", expect.anything());
  });

  it("sin sesión válida enseña «Inicia sesión con Google.» tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Mostrador sesion={SESION_ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pantalla del mostrador en el menú", () => {
  const mostrador = pantallas.find((p) => p.id === "prestamos-mostrador");

  it("la ve IT: GET /api/prestamos/vencidos responde bien", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(mostrador?.titulo).toBe("Mostrador de IT");
    expect(await mostrador?.visible?.(SESION_IT)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("no la ve quien recibe 403 de GET /api/prestamos/vencidos", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await mostrador?.visible?.(SESION_ANA)).toBe(false);
  });
});
