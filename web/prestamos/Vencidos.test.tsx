import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Vencidos } from "./Vencidos.js";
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

describe("pantalla Préstamos vencidos (HU-SEG-01)", () => {
  const vencidos = pantallas.find((p) => p.id === "prestamos-vencidos");

  it("está en la lista de pantallas del contexto con su título", () => {
    expect(vencidos?.titulo).toBe("Préstamos vencidos");
  });

  it("la ve IT: GET /api/prestamos/vencidos responde 200 con el token de la sesión", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(await vencidos?.visible?.(SESION_IT)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("un empleado no la ve: GET /api/prestamos/vencidos responde 403 «Solo IT puede hacer esto.»", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await vencidos?.visible?.(SESION_ANA)).toBe(false);
  });

  it("criterios 1 y 2: enseña primero el «Portátil 07» y después el «Monitor 03» y el «Proyector 04», cada uno con su persona y su devolución", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "e1", nombre: "Portátil 07", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" },
          { id: "e2", nombre: "Monitor 03", persona: "luis.gomez@empresa.com", devolucion: "2020-12-01" },
          { id: "e3", nombre: "Proyector 04", persona: "eva.ruiz@empresa.com", devolucion: "2020-12-05" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Vencidos sesion={SESION_IT} />);
    // La tabla del kit rellena sus filas después de montarse: se espera a la primera antes de leerla.
    await screen.findByText("Portátil 07");
    const tabla = screen.getByRole("grid", { name: "Préstamos vencidos" });
    const filas = within(tabla).getAllByRole("row").slice(1);
    expect(filas.map((fila) => Array.from(fila.querySelectorAll('[role="rowheader"], [role="gridcell"]'), (celda) => celda.textContent))).toEqual([
      ["Portátil 07", "ana.perez@empresa.com", "2020-11-20"],
      ["Monitor 03", "luis.gomez@empresa.com", "2020-12-01"],
      ["Proyector 04", "eva.ruiz@empresa.com", "2020-12-05"],
    ]);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin préstamos vencidos lo dice", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Vencidos sesion={SESION_IT} />);
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
  });

  it("un error de la API se enseña tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Vencidos sesion={SESION_ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });
});
