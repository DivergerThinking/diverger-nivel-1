import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { PrestamosVencidos } from "./PrestamosVencidos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "tecnico@empresa.com", nombre: "Técnico" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos (HU-SEG-01)", () => {
  it("enseña los vencidos en el orden de la API, con equipo, persona y devolución, pedidos con el token de la sesión", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "mo-03", nombre: "Monitor 03", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" },
          { id: "pc-07", nombre: "Portátil 07", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<PrestamosVencidos sesion={SESION} />);
    await screen.findByText("Monitor 03");
    // Las filas de datos, sin la de los títulos de las columnas.
    const filas = screen.getAllByRole("row").filter((f) => f.textContent.includes("@empresa.com"));
    expect(filas.map((f) => f.textContent)).toEqual([
      expect.stringContaining("Monitor 03") as string,
      expect.stringContaining("Portátil 07") as string,
    ]);
    expect(filas[0]?.textContent).toContain("luis.gomez@empresa.com");
    expect(filas[0]?.textContent).toContain("2020-11-20");
    expect(filas[1]?.textContent).toContain("ana.perez@empresa.com");
    expect(filas[1]?.textContent).toContain("2020-12-01");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin vencidos lo dice", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<PrestamosVencidos sesion={SESION} />);
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
  });

  it("enseña tal cual el 403 «Solo IT puede hacer esto.» de la API", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<PrestamosVencidos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  it("solo se enseña a quien puede leer los préstamos vencidos (IT)", async () => {
    const vencidos = pantallas.find((p) => p.id === "prestamos-vencidos");
    expect(vencidos?.titulo).toBe("Préstamos vencidos");
    const visible = vencidos?.visible;
    if (!visible) throw new Error("La pantalla de vencidos tiene que llevar visible");

    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(await visible(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });

    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await visible(SESION)).toBe(false);
  });
});
