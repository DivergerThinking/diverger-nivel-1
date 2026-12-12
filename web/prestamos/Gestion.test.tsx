import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Gestion } from "./Gestion.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "IT1@Empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

function simular(cuerpo: unknown, status = 200) {
  const fetch = vi.fn(() => Promise.resolve(respuesta(cuerpo, status)));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Gestión de préstamos", () => {
  it("enseña los préstamos vencidos, pedidos con el token de la sesión", async () => {
    const fetch = simular([{ id: "eq-1", nombre: "Portátil 07", persona: "empleado1@empresa.com", devolucion: "2020-11-01" }]);
    render(<Gestion sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(screen.getByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("empleado1@empresa.com")).toBeTruthy();
    expect(screen.getByText("2020-11-01")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin vencidos, enseña la lista vacía con la marca de su operación", async () => {
    simular([]);
    render(<Gestion sesion={SESION} />);
    expect((await screen.findByText("No hay préstamos vencidos.")).getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("enseña tal cual el 403 «Solo IT puede hacer esto.»", async () => {
    simular({ error: "Solo IT puede hacer esto." }, 403);
    render(<Gestion sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });
});

describe("visibilidad de la gestión de préstamos (HU-ACC-02)", () => {
  const gestion = pantallas.find((p) => p.id === "prestamos-gestion");

  it("es la pantalla Gestion", () => {
    expect(gestion?.Componente).toBe(Gestion);
  });

  it("la ve una cuenta de IT, porque GET /api/prestamos/vencidos le responde bien", async () => {
    const fetch = simular([]);
    expect(await gestion?.visible?.(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("no la ve quien recibe 403 «Solo IT puede hacer esto.»", async () => {
    simular({ error: "Solo IT puede hacer esto." }, 403);
    expect(await gestion?.visible?.(SESION)).toBe(false);
  });
});
