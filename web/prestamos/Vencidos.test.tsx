import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Vencidos } from "./Vencidos.js";
import { pantallas } from "./index.js";

const IT: Sesion = { token: "token-de-it", persona: { email: "IT@Empresa.com", nombre: "IT" } };
const ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.lopez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

function simularApi(vencidos: Response) {
  const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(vencidos));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos (HU-ACC-02)", () => {
  it("pide los vencidos con el token de la sesión y los enseña con su equipo, persona y devolución", async () => {
    const fetch = simularApi(respuesta([
      { id: "e1", nombre: "Portátil 07", persona: "ana.lopez@empresa.com", devolucion: "2020-12-01" },
      { id: "e2", nombre: "Monitor 03", persona: "luis.gil@empresa.com", devolucion: "2020-12-10" },
    ]));
    render(<Vencidos sesion={IT} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("ana.lopez@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2020-12-01")).toBeTruthy();
    expect(within(tabla).getByText("Monitor 03")).toBeTruthy();
    expect(within(tabla).getByText("luis.gil@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2020-12-10")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin préstamos vencidos enseña la lista vacía con la marca de la operación", async () => {
    simularApi(respuesta([]));
    render(<Vencidos sesion={IT} />);
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("a quien no es de IT le enseña tal cual el error de la API", async () => {
    simularApi(respuesta({ error: "Solo IT puede hacer esto." }, 403));
    render(<Vencidos sesion={ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  it("solo la ve quien puede consultar los vencidos", async () => {
    const pantalla = pantallas.find((p) => p.id === "prestamos-vencidos");
    expect(pantalla?.titulo).toBe("Préstamos vencidos");
    simularApi(respuesta([]));
    expect(await pantalla?.visible?.(IT)).toBe(true);
    simularApi(respuesta({ error: "Solo IT puede hacer esto." }, 403));
    expect(await pantalla?.visible?.(ANA)).toBe(false);
  });
});
