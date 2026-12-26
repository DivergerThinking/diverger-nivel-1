import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Historial } from "./Historial.js";
import { pantallas } from "./index.js";

const IT: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };
const LUIS: Sesion = { token: "token-de-luis", persona: { email: "luis.gomez@empresa.com", nombre: "Luis Gómez" } };

const EQUIPOS = [
  { id: "eq-7", nombre: "Portátil 07", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
  { id: "eq-3", nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
];

// Como los responde la API: del más reciente al más antiguo.
const HISTORIALES: Record<string, unknown> = {
  "eq-7": [
    { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
    { persona: "ana.perez@empresa.com", devolucion: "2026-11-10", estado: "devuelto" },
  ],
  "eq-3": [{ persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado" }],
  "eq-1": [],
};

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La API simulada: los vencidos, los equipos y el historial de cada uno; uno que no está responde 404. */
function simular(equipos: unknown = EQUIPOS) {
  const fetch = vi.fn((ruta: string) => {
    if (ruta === "/api/prestamos/vencidos") return Promise.resolve(respuesta([]));
    if (ruta === "/api/equipos") return Promise.resolve(respuesta(equipos));
    const id = /^\/api\/equipos\/([^/]+)\/historial$/.exec(ruta)?.[1] ?? "";
    const historial = HISTORIALES[decodeURIComponent(id)];
    return Promise.resolve(historial ? respuesta(historial) : respuesta({ error: "No existe el equipo" }, 404));
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Historial de un equipo", () => {
  it("al abrirla lee los vencidos y los equipos con el token de la sesión y deja elegir uno", async () => {
    const fetch = simular();
    render(<Historial sesion={IT} />);
    const equipos = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(equipos).findByText("Portátil 07")).toBeTruthy();
    expect(within(equipos).getByText("Monitor 03")).toBeTruthy();
    expect(equipos.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect((await screen.findByText("No hay préstamos vencidos.")).getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    const formulario = screen.getByRole("form", { name: "Ver el historial de un equipo" });
    await waitFor(() => {
      expect(formulario.querySelector<HTMLSelectElement>('select[name="id"]')?.value).toBe("eq-7");
    });
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("del equipo elegido enseña primero la reserva de Luis y después el préstamo devuelto de Ana (HU-CON-02, criterio 1)", async () => {
    const fetch = simular();
    render(<Historial sesion={IT} />);
    const tabla = await screen.findByRole("grid", { name: "Historial del equipo" });
    const luis = (await within(tabla).findByText("luis.gomez@empresa.com")).closest('[role="row"]');
    const ana = within(tabla).getByText("ana.perez@empresa.com").closest('[role="row"]');
    expect(luis?.textContent).toContain("2099-11-20");
    expect(luis?.textContent).toContain("reservado");
    expect(ana?.textContent).toContain("2026-11-10");
    expect(ana?.textContent).toContain("devuelto");
    const filas = within(tabla).getAllByRole("row");
    expect(filas.indexOf(luis as HTMLElement)).toBeLessThan(filas.indexOf(ana as HTMLElement));
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.obtenerHistorial");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-7/historial", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("al elegir el Monitor 03 enseña el préstamo de Ana, prestado (HU-CON-02, criterio 2)", async () => {
    const fetch = simular();
    render(<Historial sesion={IT} />);
    await within(await screen.findByRole("grid", { name: "Historial del equipo" })).findByText("luis.gomez@empresa.com");
    const selector = screen.getByRole("form", { name: "Ver el historial de un equipo" }).querySelector<HTMLSelectElement>('select[name="id"]');
    if (!selector) throw new Error("Falta el selector del equipo");
    fireEvent.change(selector, { target: { value: "eq-3" } });
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-3/historial", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
    });
    const tabla = await screen.findByRole("grid", { name: "Historial del equipo" });
    await waitFor(() => {
      expect(within(tabla).queryByText("luis.gomez@empresa.com")).toBeNull();
    });
    const ana = (await within(tabla).findByText("ana.perez@empresa.com")).closest('[role="row"]');
    expect(ana?.textContent).toContain("2099-11-20");
    expect(ana?.textContent).toContain("prestado");
  });

  it("con «Ver historial» vuelve a leer el historial del equipo elegido", async () => {
    const fetch = simular();
    render(<Historial sesion={IT} />);
    await within(await screen.findByRole("grid", { name: "Historial del equipo" })).findByText("luis.gomez@empresa.com");
    fireEvent.submit(screen.getByRole("form", { name: "Ver el historial de un equipo" }));
    await waitFor(() => {
      expect(fetch.mock.calls.filter(([ruta]) => ruta === "/api/equipos/eq-7/historial")).toHaveLength(2);
    });
  });

  it("si el equipo no existe enseña tal cual «No existe el equipo» (HU-CON-02, criterio 3)", async () => {
    simular([{ id: "no-existe", nombre: "Portátil 99", estado: "disponible" }]);
    render(<Historial sesion={IT} />);
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
    expect(screen.queryByRole("grid", { name: "Historial del equipo" })).toBeNull();
  });

  it("un equipo sin préstamos lo dice, con la marca de la operación", async () => {
    simular([{ id: "eq-1", nombre: "Proyector 01", estado: "disponible" }]);
    render(<Historial sesion={IT} />);
    const vacia = await screen.findByText("Este equipo no ha tenido préstamos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.obtenerHistorial");
  });

  it("a un empleado que no es de IT le enseña tal cual el 403 de la API", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Historial sesion={LUIS} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("la ve IT, porque GET /api/prestamos/vencidos le responde 200", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    const pantalla = pantallas.find((p) => p.id === "prestamos-historial");
    expect(pantalla?.visible).toBeDefined();
    expect(await pantalla?.visible?.(IT)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("no la ve un empleado que no es de IT, porque GET /api/prestamos/vencidos le responde 403", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    const pantalla = pantallas.find((p) => p.id === "prestamos-historial");
    expect(await pantalla?.visible?.(LUIS)).toBe(false);
  });
});
