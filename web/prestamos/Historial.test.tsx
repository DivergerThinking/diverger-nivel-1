import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Historial } from "./Historial.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-inventario", persona: { email: "inventario@empresa.com", nombre: "Inventario" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const EQUIPOS = [
  { id: "eq-1", nombre: "Proyector 02", estado: "disponible" },
  { id: "eq-7", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
];

const HISTORIAL = [
  { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
  { persona: "luis.gomez@empresa.com", devolucion: "2020-11-25", estado: "devuelto" },
];

/** La API simulada: cada ruta responde con lo suyo; el historial, con `historial`. */
function apiFalsa({
  equipos = () => respuesta(EQUIPOS),
  vencidos = () => respuesta([]),
  historial = () => respuesta(HISTORIAL),
}: { equipos?: () => Response; vencidos?: () => Response; historial?: () => Response } = {}) {
  return vi.fn<(ruta: string, opciones?: RequestInit) => Promise<Response>>((ruta) => {
    if (ruta === "/api/equipos") return Promise.resolve(equipos());
    if (ruta === "/api/prestamos/vencidos") return Promise.resolve(vencidos());
    return Promise.resolve(historial());
  });
}

/** Elige el equipo en el selector y pide su historial. */
async function verHistorialDe(container: HTMLElement, id: string) {
  await screen.findByRole("form", { name: "Ver el historial de un equipo" });
  const selector = container.querySelector<HTMLSelectElement>('select[name="id"]');
  if (!selector) throw new Error("Falta el selector de equipo");
  fireEvent.change(selector, { target: { value: id } });
  fireEvent.submit(screen.getByRole("form", { name: "Ver el historial de un equipo" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Historial de un equipo (HU-SEG-02)", () => {
  it("criterio 1: al elegir «Portátil 07» ve primero el préstamo de ana.perez@empresa.com reservado y después el de luis.gomez@empresa.com devuelto", async () => {
    const fetch = apiFalsa();
    vi.stubGlobal("fetch", fetch);
    const { container } = render(<Historial sesion={SESION} />);
    await verHistorialDe(container, "eq-7");
    const tabla = within(await screen.findByRole("grid", { name: "Historial de Portátil 07" }));
    const filas = tabla.getAllByRole("row").filter((f) => f.textContent.includes("@empresa.com"));
    expect(filas.map((f) => f.textContent)).toEqual([
      "ana.perez@empresa.com2099-11-20reservado",
      "luis.gomez@empresa.com2020-11-25devuelto",
    ]);
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-7/historial", { method: "GET", headers: { authorization: "Bearer token-de-inventario" } });
  });

  it("criterio 2: si el equipo no existe enseña «No existe el equipo» tal cual lo da la API", async () => {
    vi.stubGlobal("fetch", apiFalsa({ historial: () => respuesta({ error: "No existe el equipo" }, 404) }));
    const { container } = render(<Historial sesion={SESION} />);
    await verHistorialDe(container, "eq-7");
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
    expect(screen.queryByRole("grid", { name: "Historial de Portátil 07" })).toBeNull();
  });

  it("deja elegir entre los equipos de la API, pedidos con el token de la sesión, y lleva las marcas del contrato", async () => {
    const fetch = apiFalsa();
    vi.stubGlobal("fetch", fetch);
    const { container } = render(<Historial sesion={SESION} />);
    await screen.findByRole("form", { name: "Ver el historial de un equipo" });
    const opciones = [...container.querySelectorAll<HTMLOptionElement>('select[name="id"] option')].map((o) => o.value).filter(Boolean);
    expect(opciones).toEqual(["eq-1", "eq-7"]);
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-inventario" } });
    expect(container.querySelector('[data-operacion="prestamos.listarEquipos"]')).toBeTruthy();
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
    expect(container.querySelector('[data-operacion="prestamos.listarVencidos"]')).toBeTruthy();
    await verHistorialDe(container, "eq-7");
    await screen.findByRole("grid", { name: "Historial de Portátil 07" });
    expect(container.querySelector('[data-operacion="prestamos.verHistorial"]')).toBeTruthy();
  });

  it("sin préstamos lo dice, también con la marca de la operación", async () => {
    vi.stubGlobal("fetch", apiFalsa({ historial: () => respuesta([]) }));
    const { container } = render(<Historial sesion={SESION} />);
    await verHistorialDe(container, "eq-1");
    expect(await screen.findByText("Este equipo no ha tenido préstamos.")).toBeTruthy();
    expect(container.querySelector('[data-operacion="prestamos.verHistorial"]')).toBeTruthy();
  });

  it("a una cuenta que no es de IT le enseña el 403 de la API tal cual", async () => {
    vi.stubGlobal("fetch", apiFalsa({ vencidos: () => respuesta({ error: "Solo IT puede hacer esto." }, 403) }));
    render(<Historial sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });
});

describe("pantalla de historial en el contexto prestamos", () => {
  const historial = pantallas.find((p) => p.id === "prestamos-historial");

  it("la ve quien puede ver los vencidos (IT)", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(historial?.Componente).toBe(Historial);
    expect(await historial?.visible?.(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-inventario" } });
  });

  it("no la ve una cuenta que no es de IT (403)", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await historial?.visible?.(SESION)).toBe(false);
  });
});
