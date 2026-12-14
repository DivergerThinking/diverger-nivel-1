import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Historial } from "./Historial.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

const PORTATIL = { id: "e1", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
const MONITOR = { id: "e2", nombre: "Monitor 02", estado: "disponible" };
const HISTORIAL = [
  { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
  { persona: "luis.gomez@empresa.com", devolucion: "2020-11-01", estado: "devuelto" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/**
 * Simula la API: GET /api/equipos responde `equipos`, GET /api/prestamos/vencidos responde `vencidos` y cualquier otra
 * llamada (el historial que pide la persona) responde `historial`.
 */
function simularApi(
  equipos: unknown[],
  historial: () => Response = () => respuesta(HISTORIAL),
  vencidos: () => Response = () => respuesta([]),
) {
  const fetch = vi.fn((ruta: string, opciones: { method: string }) => {
    if (ruta === "/api/equipos" && opciones.method === "GET") return Promise.resolve(respuesta(equipos));
    if (ruta === "/api/prestamos/vencidos" && opciones.method === "GET") return Promise.resolve(vencidos());
    return Promise.resolve(historial());
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const formularioDeConsulta = () => screen.findByRole("form", { name: "Consultar el historial" });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Historial de un equipo (HU-EQU-03)", () => {
  it("pide los equipos con el token de la sesión y los ofrece para elegir", async () => {
    const fetch = simularApi([PORTATIL, MONITOR]);
    render(<Historial sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    const formulario = await formularioDeConsulta();
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    expect([...(selector?.options ?? [])].map((o) => o.value).filter(Boolean)).toEqual(["e1", "e2"]);
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("consulta el historial del equipo elegido con el token de la sesión, del más reciente al más antiguo", async () => {
    const fetch = simularApi([PORTATIL, MONITOR]);
    render(<Historial sesion={SESION} />);
    fireEvent.submit(await formularioDeConsulta());
    const tabla = await screen.findByRole("grid", { name: "Historial del Portátil 07" });
    expect(await within(tabla).findByText("luis.gomez@empresa.com")).toBeTruthy();
    const filas = within(tabla).getAllByRole("row").slice(1);
    expect(filas.map((f) => f.textContent)).toEqual([
      expect.stringMatching(/ana\.perez@empresa\.com.*2099-11-20.*reservado/),
      expect.stringMatching(/luis\.gomez@empresa\.com.*2020-11-01.*devuelto/),
    ]);
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarHistorial");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/historial", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("consulta el equipo que elige IT", async () => {
    const fetch = simularApi([PORTATIL, MONITOR], () => respuesta([]));
    render(<Historial sesion={SESION} />);
    const formulario = await formularioDeConsulta();
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    if (selector) fireEvent.change(selector, { target: { value: "e2" } });
    fireEvent.submit(formulario);
    const vacia = await screen.findByText("Este equipo no ha tenido préstamos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarHistorial");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e2/historial", expect.objectContaining({ method: "GET" }));
  });

  it("si el equipo no existe, enseña tal cual «No existe el equipo»", async () => {
    simularApi([PORTATIL], () => respuesta({ error: "No existe el equipo" }, 404));
    render(<Historial sesion={SESION} />);
    fireEvent.submit(await formularioDeConsulta());
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
  });

  it("si la API responde 403, enseña tal cual «Solo IT puede hacer esto.»", async () => {
    simularApi([PORTATIL], () => respuesta({ error: "Solo IT puede hacer esto." }, 403));
    render(<Historial sesion={SESION} />);
    fireEvent.submit(await formularioDeConsulta());
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  it("enseña los préstamos vencidos de la API con su marca, pedidos con el token de la sesión", async () => {
    const VENCIDO = { id: "e1", nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2020-11-01" };
    const fetch = simularApi([PORTATIL], undefined, () => respuesta([VENCIDO]));
    render(<Historial sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    const fila = (await within(tabla).findByText("2020-11-01")).closest("[role=row]");
    expect(fila?.textContent).toContain("luis.gomez@empresa.com");
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("si la lista de equipos falla, enseña tal cual el mensaje de la API", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401))));
    render(<Historial sesion={SESION} />);
    const avisos = await screen.findAllByRole("alert");
    expect(avisos.map((a) => a.textContent)).toContain("Inicia sesión con Google.");
  });
});

describe("pantallas del contexto prestamos: historial", () => {
  it("la pantalla del historial es solo de IT: la ve quien puede pedir los vencidos", async () => {
    const historial = pantallas.find((p) => p.id === "prestamos-historial");
    expect(historial?.Componente).toBe(Historial);
    const fetch = vi.fn(() => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    vi.stubGlobal("fetch", fetch);
    expect(await historial?.visible?.(SESION)).toBe(false);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", expect.objectContaining({ method: "GET" }));
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(respuesta([]))));
    expect(await historial?.visible?.(SESION)).toBe(true);
  });
});
