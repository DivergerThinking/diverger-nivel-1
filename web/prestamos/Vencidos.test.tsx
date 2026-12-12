import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Vencidos } from "./Vencidos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it1@empresa.com", nombre: "IT" } };

function simular(cuerpo: unknown, status = 200) {
  const fetch = vi.fn(() =>
    Promise.resolve(new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } })),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos (HU-SEG-01)", () => {
  it("enseña los vencidos en el orden de la API, con el nombre, la persona y la devolución, pedidos con el token de la sesión", async () => {
    const fetch = simular([
      { id: "eq-7", nombre: "Portátil 07", persona: "empleado1@empresa.com", devolucion: "2020-12-01" },
      { id: "eq-3", nombre: "Monitor 03", persona: "empleado2@empresa.com", devolucion: "2020-12-10" },
    ]);
    render(<Vencidos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    const enTabla = within(tabla);
    expect(enTabla.getByText("empleado1@empresa.com")).toBeTruthy();
    expect(enTabla.getByText("2020-12-01")).toBeTruthy();
    expect(enTabla.getByText("empleado2@empresa.com")).toBeTruthy();
    expect(enTabla.getByText("2020-12-10")).toBeTruthy();
    const texto = tabla.textContent;
    expect(texto.indexOf("Portátil 07")).toBeGreaterThanOrEqual(0);
    expect(texto.indexOf("Portátil 07")).toBeLessThan(texto.indexOf("Monitor 03"));
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin vencidos, enseña la lista vacía con la marca de su operación", async () => {
    simular([]);
    render(<Vencidos sesion={SESION} />);
    expect((await screen.findByText("No hay préstamos vencidos.")).getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("enseña tal cual el 403 «Solo IT puede hacer esto.»", async () => {
    simular({ error: "Solo IT puede hacer esto." }, 403);
    render(<Vencidos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });
});

describe("visibilidad de los préstamos vencidos (HU-SEG-01)", () => {
  const vencidos = pantallas.find((p) => p.id === "prestamos-vencidos");

  it("es la pantalla Vencidos", () => {
    expect(vencidos?.Componente).toBe(Vencidos);
  });

  it("la ve una cuenta de IT, porque GET /api/prestamos/vencidos le responde bien", async () => {
    const fetch = simular([]);
    expect(await vencidos?.visible?.(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("no la ve quien recibe 403 «Solo IT puede hacer esto.»", async () => {
    simular({ error: "Solo IT puede hacer esto." }, 403);
    expect(await vencidos?.visible?.(SESION)).toBe(false);
  });
});
