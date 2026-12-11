import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Historial } from "./Historial.js";
import { pantallas } from "./index.js";

const SESION_IT: Sesion = { token: "token-de-it", persona: { email: "IT@Empresa.com", nombre: "IT" } };
const SESION_ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };
const ANA = "ana.perez@empresa.com";
const LUIS = "luis.gomez@empresa.com";

const PORTATIL = { id: "e1", nombre: "Portátil 07", estado: "reservado", persona: ANA, devolucion: "2099-11-20" };
const MONITOR = { id: "e2", nombre: "Monitor 03", estado: "disponible" };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La API: GET /api/equipos da la lista y GET /api/equipos/{id}/historial da la respuesta indicada. */
function apiConHistorial(historial: () => Response, lista: unknown[] = [PORTATIL, MONITOR]) {
  return vi.fn((ruta: string) => Promise.resolve(ruta.endsWith("/historial") ? historial() : respuesta(lista)));
}

async function consultar() {
  const formulario = await screen.findByRole("form", { name: "Consultar el historial de un equipo" });
  fireEvent.submit(formulario);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Historial de un equipo (HU-SEG-02)", () => {
  const historial = pantallas.find((p) => p.id === "prestamos-historial");

  it("está en la lista de pantallas del contexto con su título", () => {
    expect(historial?.titulo).toBe("Historial de un equipo");
  });

  it("la ve IT: GET /api/prestamos/vencidos responde 200 con el token de la sesión", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(await historial?.visible?.(SESION_IT)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("un empleado no la ve: GET /api/prestamos/vencidos responde 403 «Solo IT puede hacer esto.»", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await historial?.visible?.(SESION_ANA)).toBe(false);
  });

  it("deja elegir entre los equipos de GET /api/equipos, pedidos con el token de la sesión", async () => {
    const fetch = apiConHistorial(() => respuesta([]));
    vi.stubGlobal("fetch", fetch);
    render(<Historial sesion={SESION_IT} />);
    const formulario = await screen.findByRole("form", { name: "Consultar el historial de un equipo" });
    expect(within(formulario).getByRole("button", { name: /Equipo/ }).textContent).toContain("Portátil 07");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("criterio 1: consulta el historial del «Portátil 07» y enseña primero la reserva de ana.perez@empresa.com y después el préstamo devuelto de luis.gomez@empresa.com", async () => {
    const fetch = apiConHistorial(() =>
      respuesta([
        { persona: ANA, devolucion: "2099-11-20", estado: "reservado" },
        { persona: LUIS, devolucion: "2020-11-20", estado: "devuelto" },
      ]),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Historial sesion={SESION_IT} />);
    await consultar();
    // La tabla del kit rellena sus filas después de montarse: se espera a la primera antes de leerla.
    await screen.findByText(LUIS);
    const tabla = screen.getByRole("grid", { name: "Historial de «Portátil 07»" });
    const filas = within(tabla).getAllByRole("row").slice(1);
    expect(filas.map((fila) => Array.from(fila.querySelectorAll('[role="rowheader"], [role="gridcell"]'), (celda) => celda.textContent))).toEqual([
      [ANA, "2099-11-20", "reservado"],
      [LUIS, "2020-11-20", "devuelto"],
    ]);
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/historial", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("un equipo que no se ha prestado nunca lo dice", async () => {
    vi.stubGlobal("fetch", apiConHistorial(() => respuesta([])));
    render(<Historial sesion={SESION_IT} />);
    await consultar();
    expect(await screen.findByText("Este equipo no se ha prestado nunca.")).toBeTruthy();
  });

  it("sin equipos dados de alta no deja consultar ninguno", async () => {
    vi.stubGlobal("fetch", apiConHistorial(() => respuesta([]), []));
    render(<Historial sesion={SESION_IT} />);
    expect(await screen.findByText("No hay equipos dados de alta.")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Consultar el historial de un equipo" })).toBeNull();
  });

  it.each([
    ["criterio 2", 404, "No existe el equipo"],
    ["cuenta que no es de IT", 403, "Solo IT puede hacer esto."],
  ])("%s: enseña el mensaje de la API tal cual (%i «%s»)", async (_criterio, status, mensaje) => {
    vi.stubGlobal("fetch", apiConHistorial(() => respuesta({ error: mensaje }, status)));
    render(<Historial sesion={SESION_IT} />);
    await consultar();
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(screen.queryByRole("grid")).toBeNull();
  });
});
