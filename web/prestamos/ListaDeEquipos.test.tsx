import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { ListaDeEquipos } from "./ListaDeEquipos.js";

const SESION: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const LISTA = [
  { id: "eq-1", nombre: "Portátil 07", estado: "disponible" },
  { id: "eq-2", nombre: "Monitor 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("enseña cada equipo con su estado, persona y devolución, con el token de la sesión", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "eq-1", nombre: "Portátil 07", estado: "disponible" },
          { id: "eq-2", nombre: "Monitor 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<ListaDeEquipos sesion={SESION} />);
    expect(await screen.findByRole("grid", { name: "Equipos de la oficina" })).toBeTruthy();
    expect(screen.getByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("disponible")).toBeTruthy();
    expect(screen.getByText("Monitor 02")).toBeTruthy();
    expect(screen.getByText("prestado")).toBeTruthy();
    expect(screen.getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-11-20")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "GET",
      headers: { authorization: "Bearer token-de-ana" },
    });
  });

  it("enseña el mensaje de error de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<ListaDeEquipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
    expect(screen.queryByRole("grid", { name: "Equipos de la oficina" })).toBeNull();
  });

  it("pide un equipo libre con su fecha de devolución y el token de la sesión, y lo enseña reservado a su nombre", async () => {
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(
        ruta.endsWith("/solicitud")
          ? respuesta({ id: "eq-1", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, 201)
          : respuesta(LISTA),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<ListaDeEquipos sesion={SESION} />);
    await screen.findByRole("grid", { name: "Equipos de la oficina" });
    fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: "2099-11-20" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Pedir" })[0] as HTMLElement);
    expect(await screen.findByText("reservado")).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-ana", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
  });

  it("enseña el mensaje de error de la API al pedir un equipo tal cual", async () => {
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(
        ruta.endsWith("/solicitud") ? respuesta({ error: "El equipo no está disponible" }, 409) : respuesta(LISTA),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<ListaDeEquipos sesion={SESION} />);
    await screen.findByRole("grid", { name: "Equipos de la oficina" });
    fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: "2099-11-20" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Pedir" })[0] as HTMLElement);
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está disponible");
  });

  it.each([
    "La fecha de devolución ya ha pasado",
    "La fecha de devolución no es válida",
    "Falta la fecha de devolución",
  ])("enseña tal cual el error de fecha de la API «%s» al pedir un equipo", async (mensaje) => {
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(ruta.endsWith("/solicitud") ? respuesta({ error: mensaje }, 400) : respuesta(LISTA)),
    );
    vi.stubGlobal("fetch", fetch);
    render(<ListaDeEquipos sesion={SESION} />);
    await screen.findByRole("grid", { name: "Equipos de la oficina" });
    fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: "2020-11-20" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Pedir" })[0] as HTMLElement);
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(screen.getByRole("grid", { name: "Equipos de la oficina" })).toBeTruthy();
  });
});
