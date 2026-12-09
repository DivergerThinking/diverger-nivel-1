import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { HistorialEquipo } from "./HistorialEquipo.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "tecnico@empresa.com", nombre: "Técnico" } };

const EQUIPOS = [
  { id: "pc-07", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
  { id: "mo-03", nombre: "Monitor 03", estado: "disponible" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La lista de equipos y, después, la respuesta del historial. */
function apiCon(historial: Response) {
  const fetch = vi.fn((ruta: string) => Promise.resolve(ruta === "/api/equipos" ? respuesta(EQUIPOS) : historial));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function fila(texto: string): HTMLElement {
  const encontrada = screen.getAllByRole("row").find((f) => f.textContent.includes(texto));
  if (!encontrada) throw new Error(`No hay fila para ${texto}`);
  return encontrada;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Historial de un equipo (HU-SEG-02)", () => {
  it("enseña los equipos para elegir, pedidos con el token de la sesión", async () => {
    const fetch = apiCon(respuesta([]));
    render(<HistorialEquipo sesion={SESION} />);
    await screen.findByText("Portátil 07");
    expect(screen.getByText("Monitor 03")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("consulta el historial del «Portátil 07» con el token de la sesión y lo enseña en el orden de la API, con persona, devolución y estado", async () => {
    const fetch = apiCon(
      respuesta([
        { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
        { persona: "luis.gomez@empresa.com", devolucion: "2026-11-20", estado: "devuelto" },
      ]),
    );
    render(<HistorialEquipo sesion={SESION} />);
    await screen.findByText("Portátil 07");
    fireEvent.click(within(fila("Portátil 07")).getByRole("button", { name: "Ver el historial" }));
    await screen.findByText("luis.gomez@empresa.com");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/historial", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
    const filas = screen.getAllByRole("row").filter((f) => f.textContent.includes("@empresa.com"));
    expect(filas).toHaveLength(2);
    expect(filas[0]?.textContent).toContain("ana.perez@empresa.com");
    expect(filas[0]?.textContent).toContain("2099-11-20");
    expect(filas[0]?.textContent).toContain("reservado");
    expect(filas[1]?.textContent).toContain("luis.gomez@empresa.com");
    expect(filas[1]?.textContent).toContain("2026-11-20");
    expect(filas[1]?.textContent).toContain("devuelto");
  });

  it("de un equipo que nunca se ha prestado lo dice", async () => {
    apiCon(respuesta([]));
    render(<HistorialEquipo sesion={SESION} />);
    await screen.findByText("Monitor 03");
    fireEvent.click(within(fila("Monitor 03")).getByRole("button", { name: "Ver el historial" }));
    expect(await screen.findByText("«Monitor 03» no se ha prestado nunca.")).toBeTruthy();
  });

  it("enseña tal cual el 404 «No existe el equipo» de la API", async () => {
    apiCon(respuesta({ error: "No existe el equipo" }, 404));
    render(<HistorialEquipo sesion={SESION} />);
    await screen.findByText("Portátil 07");
    fireEvent.click(within(fila("Portátil 07")).getByRole("button", { name: "Ver el historial" }));
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
  });

  it("enseña tal cual el 403 «Solo IT puede hacer esto.» de la API", async () => {
    apiCon(respuesta({ error: "Solo IT puede hacer esto." }, 403));
    render(<HistorialEquipo sesion={SESION} />);
    await screen.findByText("Portátil 07");
    fireEvent.click(within(fila("Portátil 07")).getByRole("button", { name: "Ver el historial" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  it("solo se enseña a quien puede leer los préstamos vencidos (IT)", async () => {
    const historial = pantallas.find((p) => p.id === "prestamos-historial");
    expect(historial?.titulo).toBe("Historial de un equipo");
    const visible = historial?.visible;
    if (!visible) throw new Error("La pantalla del historial tiene que llevar visible");

    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(await visible(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });

    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await visible(SESION)).toBe(false);
  });
});
