import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Historial } from "./Historial.js";
import { pantallas } from "./index.js";

const IT: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };
const ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.lopez@empresa.com", nombre: "Ana" } };

const PORTATIL = { id: "e1", nombre: "Portátil 07", estado: "reservado", persona: "ana.lopez@empresa.com", devolucion: "2099-11-20" };
const MONITOR = { id: "e2", nombre: "Monitor 03", estado: "disponible" };
const VENCIDO = { id: "e3", nombre: "Proyector 02", persona: "luis.gil@empresa.com", devolucion: "2020-11-20" };
const HISTORIAL = [
  { persona: "ana.lopez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
  { persona: "luis.gil@empresa.com", devolucion: "2099-11-10", estado: "devuelto" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La API simulada: los equipos, los vencidos y el historial. */
function simularApi({
  equipos = () => respuesta([PORTATIL, MONITOR]),
  vencidos = () => respuesta([VENCIDO]),
  historial = () => respuesta(HISTORIAL),
} = {}) {
  const fetch = vi.fn<typeof globalThis.fetch>((ruta) => {
    if (typeof ruta === "string" && ruta.endsWith("/historial")) return Promise.resolve(historial());
    if (ruta === "/api/prestamos/vencidos") return Promise.resolve(vencidos());
    return Promise.resolve(equipos());
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function elegirYConsultar(id: string) {
  await within(await screen.findByRole("grid", { name: "Equipos" })).findByText("Portátil 07");
  const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
  if (!selector) throw new Error("No está el selector del equipo");
  await waitFor(() => {
    expect(selector.querySelector(`option[value="${id}"]`)).toBeTruthy();
  });
  fireEvent.change(selector, { target: { value: id } });
  fireEvent.submit(screen.getByRole("form", { name: "Consultar el historial" }));
}

describe("pantalla Historial de un equipo (HU-CON-02)", () => {
  it("enseña los equipos para elegir y los vencidos, con el token de la sesión y las marcas de sus operaciones", async () => {
    const fetch = simularApi();
    render(<Historial sesion={IT} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("Monitor 03")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    const vencidos = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(vencidos).findByText("Proyector 02")).toBeTruthy();
    expect(vencidos.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(document.querySelector('select[name="id"]')).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("al consultar el «Portátil 07» enseña primero la reserva de ana.lopez@empresa.com y después el préstamo devuelto de luis.gil@empresa.com", async () => {
    const fetch = simularApi();
    render(<Historial sesion={IT} />);
    await elegirYConsultar("e1");
    const tabla = await screen.findByRole("grid", { name: "Historial de «Portátil 07»" });
    expect(await within(tabla).findByText("luis.gil@empresa.com")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.obtenerHistorial");
    const filas = within(tabla).getAllByRole("row").slice(1).map((f) => f.textContent);
    expect(filas).toEqual(["ana.lopez@empresa.com2099-11-20reservado", "luis.gil@empresa.com2099-11-10devuelto"]);
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/historial", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("un equipo sin préstamos enseña el historial vacío con la marca de la operación", async () => {
    simularApi({ historial: () => respuesta([]) });
    render(<Historial sesion={IT} />);
    await elegirYConsultar("e2");
    const vacia = await screen.findByText("«Monitor 03» no se ha prestado nunca.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.obtenerHistorial");
  });

  it("si el equipo no existe enseña tal cual «No existe el equipo»", async () => {
    simularApi({ historial: () => respuesta({ error: "No existe el equipo" }, 404) });
    render(<Historial sesion={IT} />);
    await elegirYConsultar("e1");
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
  });

  it("sin elegir un equipo no llama a la API y pide que se elija", async () => {
    const fetch = simularApi();
    render(<Historial sesion={IT} />);
    await within(await screen.findByRole("grid", { name: "Equipos" })).findByText("Portátil 07");
    fireEvent.submit(screen.getByRole("form", { name: "Consultar el historial" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Elige el equipo cuyo historial quieres ver.");
    expect(fetch.mock.calls.some(([ruta]) => typeof ruta === "string" && ruta.endsWith("/historial"))).toBe(false);
  });

  it("solo la ve quien puede consultar los vencidos", async () => {
    const pantalla = pantallas.find((p) => p.id === "prestamos-historial");
    expect(pantalla?.titulo).toBe("Historial de un equipo");
    simularApi({ vencidos: () => respuesta([]) });
    expect(await pantalla?.visible?.(IT)).toBe(true);
    simularApi({ vencidos: () => respuesta({ error: "Solo IT puede hacer esto." }, 403) });
    expect(await pantalla?.visible?.(ANA)).toBe(false);
  });
});
