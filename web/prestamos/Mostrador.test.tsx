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
