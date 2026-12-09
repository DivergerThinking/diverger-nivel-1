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

describe("pantalla Gestión de préstamos: prestar un equipo en el mostrador (HU-PRE-03)", () => {
  const MONITOR = { id: "mo-03", nombre: "Monitor 03", estado: "disponible" };

  /** La lista de equipos con el «Monitor 03» disponible y, después, la respuesta del préstamo. */
  function apiConMonitor(prestamo: Response) {
    const fetch = vi.fn((ruta: string) => Promise.resolve(ruta === "/api/equipos" ? respuesta([MONITOR]) : prestamo));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }

  async function prestar(persona: string, devolucion: string) {
    await screen.findByText("Monitor 03");
    fireEvent.click(within(fila("Monitor 03")).getByRole("button", { name: "Prestar" }));
    fireEvent.change(screen.getByLabelText(/Persona/), { target: { value: persona } });
    fireEvent.change(screen.getByLabelText(/Fecha de devolución/), { target: { value: devolucion } });
    fireEvent.submit(screen.getByRole("form", { name: "Prestar «Monitor 03»" }));
  }

  it("presta el «Monitor 03» a ana.perez@empresa.com hasta el 2099-11-20 con el token de la sesión y lo enseña prestado", async () => {
    const fetch = apiConMonitor(respuesta({ ...MONITOR, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, 201));
    render(<GestionPrestamos sesion={SESION} />);
    await prestar("ana.perez@empresa.com", "2099-11-20");
    expect(await screen.findByText("«Monitor 03» prestado a ana.perez@empresa.com hasta el 2099-11-20.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/mo-03/prestamo", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }),
    });
    const monitor = fila("Monitor 03");
    expect(within(monitor).getByText("prestado")).toBeTruthy();
    expect(within(monitor).getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(within(monitor).getByText("2099-11-20")).toBeTruthy();
    expect(within(monitor).queryByRole("button", { name: "Prestar" })).toBeNull();
    expect(screen.queryByRole("form", { name: "Prestar «Monitor 03»" })).toBeNull();
  });

  it("solo ofrece prestar los equipos disponibles", async () => {
    apiCon([RESERVADO, MONITOR, { id: "pr-02", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }], respuesta({}));
    render(<GestionPrestamos sesion={SESION} />);
    await screen.findByText("Monitor 03");
    expect(within(fila("Monitor 03")).getByRole("button", { name: "Prestar" })).toBeTruthy();
    expect(within(fila("Portátil 07")).queryByRole("button", { name: "Prestar" })).toBeNull();
    expect(within(fila("Proyector 02")).queryByRole("button", { name: "Prestar" })).toBeNull();
  });

  it.each([
    [409, "El equipo no está disponible", "ana.perez@empresa.com", "2099-11-20"],
    [400, "Faltan la persona o la fecha de devolución", "", "2099-11-20"],
    [400, "La fecha de devolución no es válida", "ana.perez@empresa.com", "2026-02-30"],
    [404, "No existe el equipo", "ana.perez@empresa.com", "2099-11-20"],
    [403, "Solo IT puede hacer esto.", "ana.perez@empresa.com", "2099-11-20"],
  ])("enseña tal cual el %i «%s» de la API", async (status, mensaje, persona, devolucion) => {
    apiConMonitor(respuesta({ error: mensaje }, status));
    render(<GestionPrestamos sesion={SESION} />);
    await prestar(persona, devolucion);
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(within(fila("Monitor 03")).getByText("disponible")).toBeTruthy();
  });
});

describe("pantalla Gestión de préstamos: apuntar la devolución de un equipo (HU-PRE-04)", () => {
  const PRESTADO = { id: "pc-07", nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };

  it("apunta la devolución del «Portátil 07» prestado con el token de la sesión y lo enseña disponible, sin persona ni devolución", async () => {
    const fetch = apiCon([PRESTADO], respuesta({ id: "pc-07", nombre: "Portátil 07", estado: "disponible" }));
    render(<GestionPrestamos sesion={SESION} />);
    await screen.findByText("Portátil 07");
    fireEvent.click(within(fila("Portátil 07")).getByRole("button", { name: "Apuntar la devolución" }));
    expect(await screen.findByText("«Portátil 07» devuelto: ya está disponible.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/devolucion", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
    const portatil = fila("Portátil 07");
    expect(within(portatil).getByText("disponible")).toBeTruthy();
    expect(within(portatil).queryByText("ana.perez@empresa.com")).toBeNull();
    expect(within(portatil).queryByText("2099-11-20")).toBeNull();
    expect(within(portatil).queryByRole("button", { name: "Apuntar la devolución" })).toBeNull();
    expect(within(portatil).getByRole("button", { name: "Prestar" })).toBeTruthy();
  });

  it("solo ofrece apuntar la devolución de los equipos prestados", async () => {
    apiCon([RESERVADO, { id: "mo-03", nombre: "Monitor 03", estado: "disponible" }, { ...PRESTADO, id: "pr-02", nombre: "Proyector 02" }], respuesta({}));
    render(<GestionPrestamos sesion={SESION} />);
    await screen.findByText("Proyector 02");
    expect(within(fila("Proyector 02")).getByRole("button", { name: "Apuntar la devolución" })).toBeTruthy();
    expect(within(fila("Portátil 07")).queryByRole("button", { name: "Apuntar la devolución" })).toBeNull();
    expect(within(fila("Monitor 03")).queryByRole("button", { name: "Apuntar la devolución" })).toBeNull();
  });

  it.each([
    [409, "El equipo no está prestado"],
    [404, "No existe el equipo"],
    [403, "Solo IT puede hacer esto."],
  ])("enseña tal cual el %i «%s» de la API", async (status, mensaje) => {
    apiCon([PRESTADO], respuesta({ error: mensaje }, status));
    render(<GestionPrestamos sesion={SESION} />);
    await screen.findByText("Portátil 07");
    fireEvent.click(within(fila("Portátil 07")).getByRole("button", { name: "Apuntar la devolución" }));
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(within(fila("Portátil 07")).getByText("prestado")).toBeTruthy();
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
