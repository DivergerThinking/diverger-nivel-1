import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Historial } from "./Historial.js";
import { pantallas } from "./index.js";

const SESION_IT: Sesion = { token: "token-de-it", persona: { email: "IT@Empresa.com", nombre: "IT" } };
const SESION_ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const EQUIPOS = [
  { id: "pc-07", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
  { id: "mon-03", nombre: "Monitor 03", estado: "disponible" },
];

// Como lo da la API: del más reciente al más antiguo.
const HISTORIAL = [
  { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
  { persona: "luis.gomez@empresa.com", devolucion: "2020-11-20", estado: "devuelto" },
];

/** Un fetch que da los vencidos y los equipos, y la respuesta indicada al historial. */
function apiConHistorial(cuerpo: unknown, status = 200) {
  return vi.fn((ruta: string) => {
    if (ruta.endsWith("/historial")) return Promise.resolve(respuesta(cuerpo, status));
    return Promise.resolve(respuesta(ruta === "/api/prestamos/vencidos" ? [] : EQUIPOS));
  });
}

async function verHistorial() {
  fireEvent.submit(await screen.findByRole("form", { name: "Ver el historial de un equipo" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Historial de un equipo (HU-SEG-02)", () => {
  it("IT elige el «Portátil 07» y ve la reserva de ana.perez@empresa.com primero y el préstamo devuelto de luis.gomez@empresa.com después", async () => {
    const fetch = apiConHistorial(HISTORIAL);
    vi.stubGlobal("fetch", fetch);
    render(<Historial sesion={SESION_IT} />);
    await verHistorial();
    await screen.findByRole("rowheader", { name: "ana.perez@empresa.com" });
    expect(screen.getAllByRole("rowheader").map((celda) => celda.textContent)).toEqual(["ana.perez@empresa.com", "luis.gomez@empresa.com"]);
    const tabla = screen.getByRole("grid", { name: "Historial de «Portátil 07»" });
    expect(tabla.textContent).toContain("2099-11-20");
    expect(tabla.textContent).toContain("reservado");
    expect(tabla.textContent).toContain("2020-11-20");
    expect(tabla.textContent).toContain("devuelto");
    const conToken = { method: "GET", headers: { authorization: "Bearer token-de-it" } };
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", conToken);
    expect(fetch).toHaveBeenCalledWith("/api/equipos", conToken);
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/historial", conToken);
  });

  it("un equipo sin préstamos dice «Este equipo no ha tenido préstamos.»", async () => {
    vi.stubGlobal("fetch", apiConHistorial([]));
    render(<Historial sesion={SESION_IT} />);
    await verHistorial();
    expect(await screen.findByText("Este equipo no ha tenido préstamos.")).toBeTruthy();
  });

  it("si el equipo ya no existe enseña «No existe el equipo» tal cual y ninguna tabla", async () => {
    vi.stubGlobal("fetch", apiConHistorial({ error: "No existe el equipo" }, 404));
    render(<Historial sesion={SESION_IT} />);
    await verHistorial();
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("a quien no es de IT le enseña «Solo IT puede hacer esto.» tal cual y no le enseña los equipos", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    vi.stubGlobal("fetch", fetch);
    render(<Historial sesion={SESION_ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("form")).toBeNull();
    expect(fetch).not.toHaveBeenCalledWith("/api/equipos", expect.anything());
  });
});

describe("pantalla de historial en el menú", () => {
  const historial = pantallas.find((p) => p.id === "prestamos-historial");

  it("la ve IT: GET /api/prestamos/vencidos responde bien", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    expect(historial?.titulo).toBe("Historial de un equipo");
    expect(await historial?.visible?.(SESION_IT)).toBe(true);
  });

  it("no la ve quien recibe 403 de GET /api/prestamos/vencidos", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await historial?.visible?.(SESION_ANA)).toBe(false);
  });
});
