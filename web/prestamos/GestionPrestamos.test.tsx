import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { GestionPrestamos } from "./GestionPrestamos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "tecnico@empresa.com", nombre: "Técnico" } };

const RESERVADO = { id: "pc-07", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

function fila(nombre: string): HTMLElement {
  const encontrada = screen.getAllByRole("row").find((f) => f.textContent.includes(nombre));
  if (!encontrada) throw new Error(`No hay fila para ${nombre}`);
  return encontrada;
}

/** La lista de equipos y, después, la respuesta de la entrega. */
function apiCon(equipos: unknown[], entrega: Response) {
  const fetch = vi.fn((ruta: string) => Promise.resolve(ruta === "/api/equipos" ? respuesta(equipos) : entrega));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Gestión de préstamos: entregar un equipo reservado (HU-PRE-02)", () => {
  it("enseña los equipos con su estado, persona y devolución, pedidos con el token de la sesión", async () => {
    const fetch = apiCon([RESERVADO, { id: "mo-03", nombre: "Monitor 03", estado: "disponible" }], respuesta({}));
    render(<GestionPrestamos sesion={SESION} />);
    await screen.findByText("Portátil 07");
    const portatil = fila("Portátil 07");
    expect(within(portatil).getByText("reservado")).toBeTruthy();
    expect(within(portatil).getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(within(portatil).getByText("2099-11-20")).toBeTruthy();
    expect(within(fila("Monitor 03")).getByText("disponible")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("entrega el «Portátil 07» reservado con el token de la sesión y lo enseña prestado a ana.perez@empresa.com hasta el 2099-11-20", async () => {
    const fetch = apiCon([RESERVADO], respuesta({ ...RESERVADO, estado: "prestado" }));
    render(<GestionPrestamos sesion={SESION} />);
    await screen.findByText("Portátil 07");
    fireEvent.click(within(fila("Portátil 07")).getByRole("button", { name: "Entregar" }));
    expect(await screen.findByText("«Portátil 07» entregado a ana.perez@empresa.com hasta el 2099-11-20.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/entrega", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
    const portatil = fila("Portátil 07");
    expect(within(portatil).getByText("prestado")).toBeTruthy();
    expect(within(portatil).getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(within(portatil).queryByRole("button", { name: "Entregar" })).toBeNull();
  });

  it("solo ofrece entregar los equipos reservados", async () => {
    apiCon(
      [
        RESERVADO,
        { id: "mo-03", nombre: "Monitor 03", estado: "disponible" },
        { id: "pr-02", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
      ],
      respuesta({}),
    );
    render(<GestionPrestamos sesion={SESION} />);
    await screen.findByText("Portátil 07");
    expect(within(fila("Portátil 07")).getByRole("button", { name: "Entregar" })).toBeTruthy();
    expect(within(fila("Monitor 03")).queryByRole("button", { name: "Entregar" })).toBeNull();
    expect(within(fila("Proyector 02")).queryByRole("button", { name: "Entregar" })).toBeNull();
  });

  it.each([
    [409, "El equipo no está reservado"],
    [404, "No existe el equipo"],
    [403, "Solo IT puede hacer esto."],
  ])("enseña tal cual el %i «%s» de la API", async (status, mensaje) => {
    apiCon([RESERVADO], respuesta({ error: mensaje }, status));
    render(<GestionPrestamos sesion={SESION} />);
    await screen.findByText("Portátil 07");
    fireEvent.click(within(fila("Portátil 07")).getByRole("button", { name: "Entregar" }));
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(within(fila("Portátil 07")).getByText("reservado")).toBeTruthy();
  });

  it("enseña tal cual el error de la API al cargar los equipos", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<GestionPrestamos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pantalla de gestión de préstamos en el contexto prestamos", () => {
  it("solo se enseña a quien puede leer los préstamos vencidos (IT)", async () => {
    const gestion = pantallas.find((p) => p.id === "prestamos-gestion");
    expect(gestion?.titulo).toBe("Gestión de préstamos");
    const visible = gestion?.visible;
    if (!visible) throw new Error("La pantalla de gestión tiene que llevar visible");

    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(await visible(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });

    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await visible(SESION)).toBe(false);
  });
});
