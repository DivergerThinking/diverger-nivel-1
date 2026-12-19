import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Mostrador } from "./Mostrador.js";
import { pantallas } from "./index.js";

const SOPORTE: Sesion = { token: "token-de-soporte", persona: { email: "soporte@empresa.com", nombre: "Soporte" } };
const ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const EQUIPOS = [
  { id: "eq-1", nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" },
  { id: "eq-2", nombre: "Portátil 07", estado: "disponible" },
];
const VENCIDOS = [{ id: "eq-1", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" }];

/** Responde a cada ruta con su cuerpo y su código. */
function api(rutas: Record<string, { cuerpo: unknown; status?: number }>) {
  return vi.fn((ruta: string) => {
    const r = rutas[ruta];
    return Promise.resolve(r ? respuesta(r.cuerpo, r.status) : respuesta({ error: "No existe" }, 404));
  });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Mostrador de IT (HU-ACC-02)", () => {
  it("el técnico ve los préstamos vencidos de GET /api/prestamos/vencidos, pedidos con el token de su sesión", async () => {
    const fetch = api({ "/api/equipos": { cuerpo: EQUIPOS }, "/api/prestamos/vencidos": { cuerpo: VENCIDOS } });
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SOPORTE} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(tabla).findByText("Monitor 03")).toBeTruthy();
    expect(within(tabla).getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2020-11-20")).toBeTruthy();
    expect(within(tabla).queryByText("Portátil 07")).toBeNull();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-soporte" } });
  });

  it("enseña los equipos con su nombre, estado, persona y devolución", async () => {
    vi.stubGlobal("fetch", api({ "/api/equipos": { cuerpo: EQUIPOS }, "/api/prestamos/vencidos": { cuerpo: [] } }));
    render(<Mostrador sesion={SOPORTE} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("disponible")).toBeTruthy();
    expect(within(tabla).getByText("prestado")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("sin préstamos vencidos lo dice, con la marca de su operación", async () => {
    vi.stubGlobal("fetch", api({ "/api/equipos": { cuerpo: EQUIPOS }, "/api/prestamos/vencidos": { cuerpo: [] } }));
    render(<Mostrador sesion={SOPORTE} />);
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("a quien no es de IT le enseña tal cual el 403 de la API «Solo IT puede hacer esto.» y ningún vencido", async () => {
    vi.stubGlobal("fetch", api({
      "/api/equipos": { cuerpo: EQUIPOS },
      "/api/prestamos/vencidos": { cuerpo: { error: "Solo IT puede hacer esto." }, status: 403 },
    }));
    render(<Mostrador sesion={ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("grid", { name: "Préstamos vencidos" })).toBeNull();
  });
});

describe("visibilidad de prestamos-mostrador", () => {
  const mostrador = pantallas.find((p) => p.id === "prestamos-mostrador");

  it("la ve IT: GET /api/prestamos/vencidos le responde 200", async () => {
    const fetch = api({ "/api/prestamos/vencidos": { cuerpo: [] } });
    vi.stubGlobal("fetch", fetch);
    expect(mostrador?.titulo).toBe("Mostrador de IT");
    expect(await mostrador?.visible?.(SOPORTE)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-soporte" } });
  });

  it("no la ve quien no es de IT: GET /api/prestamos/vencidos le responde 403", async () => {
    vi.stubGlobal("fetch", api({ "/api/prestamos/vencidos": { cuerpo: { error: "Solo IT puede hacer esto." }, status: 403 } }));
    expect(await mostrador?.visible?.(ANA)).toBe(false);
  });
});
