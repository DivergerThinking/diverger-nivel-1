import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Vencidos } from "./Vencidos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

const PROYECTOR = { id: "e2", nombre: "Proyector 01", persona: "luis.gomez@empresa.com", devolucion: "2020-11-01" };
const PORTATIL = { id: "e1", nombre: "Portátil 07", persona: "ana.perez@empresa.com", devolucion: "2020-11-10" };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

function simularApi(cuerpo: unknown, status = 200) {
  const fetch = vi.fn(() => Promise.resolve(respuesta(cuerpo, status)));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos (HU-PRE-05)", () => {
  it("pide los vencidos con el token de la sesión y los enseña del más antiguo al más reciente", async () => {
    const fetch = simularApi([PROYECTOR, PORTATIL]);
    render(<Vencidos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    const filas = within(tabla).getAllByRole("row").slice(1);
    expect(filas.map((f) => f.textContent)).toEqual([
      expect.stringMatching(/Proyector 01.*luis\.gomez@empresa\.com.*2020-11-01/),
      expect.stringMatching(/Portátil 07.*ana\.perez@empresa\.com.*2020-11-10/),
    ]);
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin vencidos, enseña que no hay con la marca de la operación", async () => {
    simularApi([]);
    render(<Vencidos sesion={SESION} />);
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("si la API responde 403, enseña tal cual «Solo IT puede hacer esto.»", async () => {
    simularApi({ error: "Solo IT puede hacer esto." }, 403);
    render(<Vencidos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });
});

describe("pantallas del contexto prestamos: vencidos", () => {
  it("la pantalla de vencidos es solo de IT: la ve quien puede pedir los vencidos", async () => {
    const vencidos = pantallas.find((p) => p.id === "prestamos-vencidos");
    expect(vencidos?.Componente).toBe(Vencidos);
    const fetch = simularApi({ error: "Solo IT puede hacer esto." }, 403);
    expect(await vencidos?.visible?.(SESION)).toBe(false);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", expect.objectContaining({ method: "GET" }));
    simularApi([]);
    expect(await vencidos?.visible?.(SESION)).toBe(true);
  });
});
