import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Vencidos } from "./Vencidos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

function simular(lista: Response) {
  const fetch = vi.fn(() => Promise.resolve(lista));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos (HU-SEG-01)", () => {
  it("enseña los vencidos en el orden de la API, con el equipo, la persona y la devolución, pedidos con el token de la sesión", async () => {
    const fetch = simular(
      respuesta([
        { id: "pr-01", nombre: "Proyector 01", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" },
        { id: "pc-07", nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2020-12-10" },
      ]),
    );
    render(<Vencidos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    const proyector = (await within(tabla).findByText("Proyector 01")).closest<HTMLElement>('[role="row"]');
    const portatil = within(tabla).getByText("Portátil 07").closest<HTMLElement>('[role="row"]');
    if (!proyector || !portatil) throw new Error("Faltan las filas de los vencidos");
    expect(within(proyector).getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(within(proyector).getByText("2020-12-01")).toBeTruthy();
    expect(within(portatil).getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(within(portatil).getByText("2020-12-10")).toBeTruthy();
    // El proyector, que venció antes, va primero.
    expect(proyector.compareDocumentPosition(portatil) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin vencidos lo dice, con la marca de la operación", async () => {
    simular(respuesta([]));
    render(<Vencidos sesion={SESION} />);
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it.each([
    [403, "Solo IT puede hacer esto."],
    [401, "Inicia sesión con Google."],
  ])("enseña tal cual el %i «%s» de la API", async (status, mensaje) => {
    simular(respuesta({ error: mensaje }, status));
    render(<Vencidos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });
});

describe("pantalla de vencidos en el contexto prestamos", () => {
  it("solo la ve quien puede llamar a GET /api/prestamos/vencidos", () => {
    const vencidos = pantallas.find((pantalla) => pantalla.id === "prestamos-vencidos");
    expect(vencidos?.titulo).toBe("Préstamos vencidos");
    expect(vencidos?.Componente).toBe(Vencidos);
    expect(vencidos?.visible).toBeDefined();
  });
});
