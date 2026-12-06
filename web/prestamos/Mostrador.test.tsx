import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Mostrador } from "./Mostrador.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

const PORTATIL = { id: "eq-1", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
const MONITOR = { id: "eq-2", nombre: "Monitor 03", estado: "disponible" };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La lista con el Portátil 07 reservado y el Monitor 03 disponible y, para la entrega, la respuesta que se da. */
function api(entrega: Response) {
  const fetch = vi.fn((ruta: string) => Promise.resolve(ruta === "/api/equipos" ? respuesta([PORTATIL, MONITOR]) : entrega));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Mostrador de IT: entregar un equipo reservado (HU-PRE-02)", () => {
  it("pide la lista con el token de la sesión y enseña cada equipo con su estado, persona y devolución", async () => {
    const fetch = api(respuesta({}));
    render(<Mostrador sesion={SESION} />);
    expect(await screen.findByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("reservado")).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-11-20")).toBeTruthy();
    expect(screen.getByText("Monitor 03")).toBeTruthy();
    expect(screen.getByText("disponible")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("solo ofrece entregar los equipos reservados", async () => {
    api(respuesta({}));
    render(<Mostrador sesion={SESION} />);
    await screen.findByText("Portátil 07");
    expect(screen.getAllByRole("button", { name: "Entregar" })).toHaveLength(1);
  });

  it("entrega el equipo con el token de la sesión y lo enseña prestado con la persona y la fecha de la solicitud", async () => {
    const fetch = api(respuesta({ ...PORTATIL, estado: "prestado" }));
    render(<Mostrador sesion={SESION} />);
    fireEvent.click(await screen.findByRole("button", { name: "Entregar" }));
    expect((await screen.findByRole("status")).textContent).toContain("entregado a ana.perez@empresa.com hasta el 2099-11-20");
    expect(screen.getByText("prestado")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Entregar" })).toBeNull();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/entrega", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
  });

  it.each([
    [409, "El equipo no está reservado"],
    [403, "Solo IT puede hacer esto."],
    [404, "No existe el equipo"],
  ])("con un %i enseña «%s» tal cual", async (status, mensaje) => {
    api(respuesta({ error: mensaje }, status));
    render(<Mostrador sesion={SESION} />);
    fireEvent.click(await screen.findByRole("button", { name: "Entregar" }));
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });

  it("si la sesión no vale enseña el mensaje de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Mostrador sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pantalla Mostrador de IT: prestar un equipo en el mostrador (HU-PRE-03)", () => {
  async function prestar(persona: string, devolucion: string) {
    fireEvent.click(await screen.findByRole("button", { name: "Prestar" }));
    fireEvent.change(screen.getByLabelText(/Persona/), { target: { value: persona } });
    fireEvent.change(screen.getByLabelText(/Fecha de devolución/), { target: { value: devolucion } });
    fireEvent.submit(screen.getByRole("form", { name: "Prestar «Monitor 03»" }));
  }

  it("solo ofrece prestar los equipos disponibles", async () => {
    api(respuesta({}));
    render(<Mostrador sesion={SESION} />);
    await screen.findByText("Monitor 03");
    expect(screen.getAllByRole("button", { name: "Prestar" })).toHaveLength(1);
  });

  it("presta el equipo con el token de la sesión, la persona y la fecha, y lo enseña prestado", async () => {
    const fetch = api(respuesta({ ...MONITOR, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }, 201));
    render(<Mostrador sesion={SESION} />);
    await prestar("luis.gomez@empresa.com", "2099-11-20");
    expect((await screen.findByRole("status")).textContent).toContain("prestado a luis.gomez@empresa.com hasta el 2099-11-20");
    expect(screen.getByText("prestado")).toBeTruthy();
    expect(screen.getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Prestar" })).toBeNull();
    expect(screen.queryByRole("form")).toBeNull();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-2/prestamo", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }),
    });
  });

  it("acepta una fecha de devolución pasada, porque IT apunta préstamos con retraso", async () => {
    const fetch = api(respuesta({ ...MONITOR, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" }, 201));
    render(<Mostrador sesion={SESION} />);
    await prestar("luis.gomez@empresa.com", "2020-11-20");
    expect((await screen.findByRole("status")).textContent).toContain("hasta el 2020-11-20");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-2/prestamo", expect.objectContaining({ body: JSON.stringify({ persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" }) }));
  });

  it.each([
    [400, "Faltan la persona o la fecha de devolución"],
    [400, "La fecha de devolución no es válida"],
    [409, "El equipo no está disponible"],
    [404, "No existe el equipo"],
    [403, "Solo IT puede hacer esto."],
  ])("con un %i enseña «%s» tal cual", async (status, mensaje) => {
    api(respuesta({ error: mensaje }, status));
    render(<Mostrador sesion={SESION} />);
    await prestar("luis.gomez@empresa.com", "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(screen.getByText("disponible")).toBeTruthy();
  });

  it("Cancelar cierra el formulario sin prestar", async () => {
    const fetch = api(respuesta({}));
    render(<Mostrador sesion={SESION} />);
    fireEvent.click(await screen.findByRole("button", { name: "Prestar" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("form")).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("pantalla Mostrador de IT: apuntar la devolución de un equipo (HU-PRE-04)", () => {
  const PRESTADO = { id: "eq-3", nombre: "Monitor 03", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" };

  /** La lista con el Portátil 07 reservado y el Monitor 03 prestado y, para la devolución, la respuesta que se da. */
  function apiConPrestado(devolucion: Response) {
    const fetch = vi.fn((ruta: string) => Promise.resolve(ruta === "/api/equipos" ? respuesta([PORTATIL, PRESTADO]) : devolucion));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }

  it("solo ofrece apuntar la devolución de los equipos prestados", async () => {
    apiConPrestado(respuesta({}));
    render(<Mostrador sesion={SESION} />);
    await screen.findByText("Monitor 03");
    expect(screen.getAllByRole("button", { name: "Apuntar la devolución" })).toHaveLength(1);
  });

  it("apunta la devolución con el token de la sesión y enseña el equipo disponible, sin persona ni devolución", async () => {
    const fetch = apiConPrestado(respuesta({ id: "eq-3", nombre: "Monitor 03", estado: "disponible" }));
    render(<Mostrador sesion={SESION} />);
    fireEvent.click(await screen.findByRole("button", { name: "Apuntar la devolución" }));
    expect((await screen.findByRole("status")).textContent).toContain("«Monitor 03» devuelto");
    expect(screen.getByText("disponible")).toBeTruthy();
    expect(screen.queryByText("luis.gomez@empresa.com")).toBeNull();
    expect(screen.queryByRole("button", { name: "Apuntar la devolución" })).toBeNull();
    expect(screen.getByRole("button", { name: "Prestar" })).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-3/devolucion", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
  });

  it.each([
    [409, "El equipo no está prestado"],
    [403, "Solo IT puede hacer esto."],
    [404, "No existe el equipo"],
  ])("con un %i enseña «%s» tal cual y el equipo sigue prestado", async (status, mensaje) => {
    apiConPrestado(respuesta({ error: mensaje }, status));
    render(<Mostrador sesion={SESION} />);
    fireEvent.click(await screen.findByRole("button", { name: "Apuntar la devolución" }));
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(screen.getByText("prestado")).toBeTruthy();
    expect(screen.getByText("luis.gomez@empresa.com")).toBeTruthy();
  });
});

describe("pantalla Mostrador de IT: quién la ve", () => {
  it("solo la ve quien puede leer los préstamos vencidos", async () => {
    const pantalla = pantallas.find((p) => p.id === "prestamos-mostrador");
    expect(pantalla?.titulo).toBe("Mostrador de IT");
    const fetch = vi.fn(() => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    vi.stubGlobal("fetch", fetch);
    expect(await pantalla?.visible?.(SESION)).toBe(false);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    expect(await pantalla?.visible?.(SESION)).toBe(true);
  });
});
