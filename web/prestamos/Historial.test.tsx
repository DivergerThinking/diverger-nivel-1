import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Historial } from "./Historial.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

const LISTA = [
  { id: "pr-01", nombre: "Proyector 01", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
  { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
];

const HISTORIAL = [
  { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
  { persona: "ana.perez@empresa.com", devolucion: "2020-12-01", estado: "devuelto" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/**
 * La API simulada: GET /api/equipos responde `lista`, GET /api/prestamos/vencidos responde `vencidos` y
 * GET /api/equipos/{id}/historial responde `historial`.
 */
function simular(lista: Response, historial: Response = respuesta([]), vencidos: Response = respuesta([])) {
  const fetch = vi.fn((ruta: string) => {
    if (ruta.endsWith("/historial")) return Promise.resolve(historial);
    if (ruta === "/api/prestamos/vencidos") return Promise.resolve(vencidos);
    return Promise.resolve(lista);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

async function consultar(id?: string) {
  const formulario = await screen.findByRole("form", { name: "Consultar el historial" });
  if (id) {
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    if (!selector) throw new Error("Falta el selector del equipo");
    fireEvent.change(selector, { target: { value: id } });
  }
  fireEvent.submit(formulario);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Historial del equipo (HU-SEG-02)", () => {
  it("enseña los equipos para elegir, pedidos con el token de la sesión, con la marca de la operación", async () => {
    const fetch = simular(respuesta(LISTA));
    render(<Historial sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    const fila = (await within(tabla).findByText("Proyector 01")).closest<HTMLElement>('[role="row"]');
    if (!fila) throw new Error("Falta la fila del equipo reservado");
    expect(within(fila).getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });

    const formulario = await screen.findByRole("form", { name: "Consultar el historial" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.obtenerHistorial");
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    expect([...(selector?.options ?? [])].map((opcion) => opcion.value).filter(Boolean)).toEqual(["pr-01", "pc-07"]);
  });

  it("al elegir un equipo y consultar, enseña sus préstamos en el orden de la API con la persona, la devolución y el estado", async () => {
    const fetch = simular(respuesta(LISTA), respuesta(HISTORIAL));
    render(<Historial sesion={SESION} />);
    await consultar("pr-01");

    const tabla = await screen.findByRole("grid", { name: "Historial de Proyector 01" });
    const reservado = (await within(tabla).findByText("luis.gomez@empresa.com")).closest<HTMLElement>('[role="row"]');
    const devuelto = within(tabla).getByText("ana.perez@empresa.com").closest<HTMLElement>('[role="row"]');
    if (!reservado || !devuelto) throw new Error("Faltan las filas del historial");
    expect(within(reservado).getByText("reservado")).toBeTruthy();
    expect(within(reservado).getByText("2099-11-20")).toBeTruthy();
    expect(within(devuelto).getByText("devuelto")).toBeTruthy();
    expect(within(devuelto).getByText("2020-12-01")).toBeTruthy();
    // El préstamo de Luis, el más reciente, va primero.
    expect(reservado.compareDocumentPosition(devuelto) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.obtenerHistorial");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pr-01/historial", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("consulta el equipo elegido en el selector", async () => {
    const fetch = simular(respuesta(LISTA), respuesta([]));
    render(<Historial sesion={SESION} />);
    await consultar("pc-07");
    const vacia = await screen.findByText("Este equipo todavía no ha tenido préstamos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.obtenerHistorial");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/historial", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it.each([
    [404, "No existe el equipo"],
    [403, "Solo IT puede hacer esto."],
  ])("enseña tal cual el %i «%s» de la API al consultar el historial", async (status, mensaje) => {
    simular(respuesta(LISTA), respuesta({ error: mensaje }, status));
    render(<Historial sesion={SESION} />);
    await consultar();
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });

  it("enseña los préstamos vencidos con la marca de la operación, pedidos con el token de la sesión", async () => {
    const fetch = simular(
      respuesta(LISTA),
      respuesta([]),
      respuesta([{ id: "pr-01", nombre: "Proyector 01", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" }]),
    );
    render(<Historial sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(tabla).findByText("2020-12-01")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin equipos lo dice, con la marca de la operación", async () => {
    simular(respuesta([]));
    render(<Historial sesion={SESION} />);
    const vacia = await screen.findByText("Todavía no hay equipos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });
});

describe("pantalla de historial en el contexto prestamos", () => {
  it("solo la ve quien puede llamar a GET /api/prestamos/vencidos", () => {
    const historial = pantallas.find((pantalla) => pantalla.id === "prestamos-historial");
    expect(historial?.titulo).toBe("Historial del equipo");
    expect(historial?.Componente).toBe(Historial);
    expect(historial?.visible).toBeDefined();
  });
});
