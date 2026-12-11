import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Gestion } from "./Gestion.js";
import { pantallas } from "./index.js";

const SESION_IT: Sesion = { token: "token-de-it", persona: { email: "IT@Empresa.com", nombre: "IT" } };
const SESION_ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Gestión de préstamos", () => {
  const gestion = pantallas.find((p) => p.id === "prestamos-gestion");

  it("la ve IT: GET /api/prestamos/vencidos responde 200 con el token de la sesión", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(await gestion?.visible?.(SESION_IT)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("un empleado no la ve: GET /api/prestamos/vencidos responde 403 «Solo IT puede hacer esto.»", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await gestion?.visible?.(SESION_ANA)).toBe(false);
  });

  it("enseña los equipos con estado, persona y devolución, pedidos con el token de la sesión", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "e1", nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
          { id: "e2", nombre: "Portátil 07", estado: "disponible" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Gestion sesion={SESION_IT} />);
    // La tabla del kit rellena sus filas después de montarse: se espera a la primera antes de leerla.
    await screen.findByText("Monitor 03");
    const tabla = screen.getByRole("grid", { name: "Gestión de préstamos" });
    expect(tabla.textContent).toContain("prestado");
    expect(tabla.textContent).toContain("ana.perez@empresa.com");
    expect(tabla.textContent).toContain("2099-11-20");
    expect(tabla.textContent).toContain("Portátil 07");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("un error de la API se enseña tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Gestion sesion={SESION_ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });
});
