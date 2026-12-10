import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { MostradorDeIT } from "./MostradorDeIT.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const LISTA = [
  { id: "eq-1", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
  { id: "eq-2", nombre: "Monitor 02", estado: "disponible" },
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Mostrador de IT: entregar", () => {
  it("enseña los equipos con su estado, persona y devolución, y entrega solo los reservados", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta(LISTA)));
    vi.stubGlobal("fetch", fetch);
    render(<MostradorDeIT sesion={SESION} />);
    expect(await screen.findByRole("grid", { name: "Equipos para el mostrador" })).toBeTruthy();
    expect(screen.getByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("reservado")).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-11-20")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Entregar" })).toHaveLength(1);
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "GET",
      headers: { authorization: "Bearer token-de-it" },
    });
  });

  it("al pulsar Entregar llama a la entrega con el token de la sesión y enseña el equipo prestado", async () => {
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(
        ruta.endsWith("/entrega")
          ? respuesta({ id: "eq-1", nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" })
          : respuesta(LISTA),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<MostradorDeIT sesion={SESION} />);
    await screen.findByRole("grid", { name: "Equipos para el mostrador" });
    fireEvent.click(screen.getByRole("button", { name: "Entregar" }));
    expect(await screen.findByText("prestado")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Entregar" })).toBeNull();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/entrega", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it" },
    });
  });

  it("enseña tal cual el mensaje de error de la API al entregar un equipo que no está reservado", async () => {
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(ruta.endsWith("/entrega") ? respuesta({ error: "El equipo no está reservado" }, 409) : respuesta(LISTA)),
    );
    vi.stubGlobal("fetch", fetch);
    render(<MostradorDeIT sesion={SESION} />);
    await screen.findByRole("grid", { name: "Equipos para el mostrador" });
    fireEvent.click(screen.getByRole("button", { name: "Entregar" }));
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está reservado");
    expect(screen.getByRole("grid", { name: "Equipos para el mostrador" })).toBeTruthy();
  });

  it("enseña el mensaje de error de la API si no se puede leer la lista", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<MostradorDeIT sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("grid", { name: "Equipos para el mostrador" })).toBeNull();
  });
});

describe("pantalla Mostrador de IT: apuntar la devolución", () => {
  const LISTA_CON_PRESTADO = [
    { id: "eq-1", nombre: "Monitor 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
  ];

  it("al pulsar Apuntar devolución llama a la devolución con el token de la sesión y enseña el equipo disponible", async () => {
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(
        ruta.endsWith("/devolucion")
          ? respuesta({ id: "eq-1", nombre: "Monitor 02", estado: "disponible" })
          : respuesta(LISTA_CON_PRESTADO),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<MostradorDeIT sesion={SESION} />);
    await screen.findByRole("grid", { name: "Equipos para el mostrador" });
    fireEvent.click(screen.getByRole("button", { name: "Apuntar devolución" }));
    expect(await screen.findByText("disponible")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Apuntar devolución" })).toBeNull();
    expect(screen.queryByText("luis.gomez@empresa.com")).toBeNull();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/devolucion", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it" },
    });
  });

  it("enseña tal cual el mensaje de error de la API al apuntar la devolución de un equipo que no está prestado", async () => {
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(
        ruta.endsWith("/devolucion") ? respuesta({ error: "El equipo no está prestado" }, 409) : respuesta(LISTA_CON_PRESTADO),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<MostradorDeIT sesion={SESION} />);
    await screen.findByRole("grid", { name: "Equipos para el mostrador" });
    fireEvent.click(screen.getByRole("button", { name: "Apuntar devolución" }));
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está prestado");
    expect(screen.getByRole("button", { name: "Apuntar devolución" })).toBeTruthy();
  });
});

describe("pantalla Mostrador de IT: prestar en el mostrador", () => {
  it("presta un equipo disponible con la persona y la devolución de los campos, con el token de la sesión", async () => {
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(
        ruta.endsWith("/prestamo")
          ? respuesta({ id: "eq-2", nombre: "Monitor 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }, 201)
          : respuesta(LISTA),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<MostradorDeIT sesion={SESION} />);
    await screen.findByRole("grid", { name: "Equipos para el mostrador" });
    fireEvent.change(screen.getByLabelText("Persona que se lleva el equipo"), { target: { value: "luis.gomez@empresa.com" } });
    fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: "2099-11-20" } });
    fireEvent.click(screen.getByRole("button", { name: "Prestar" }));
    expect(await screen.findByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Prestar" })).toBeNull();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-2/prestamo", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }),
    });
  });

  it("enseña tal cual el mensaje de error de la API si falta la persona", async () => {
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(
        ruta.endsWith("/prestamo") ? respuesta({ error: "Faltan la persona o la fecha de devolución" }, 400) : respuesta(LISTA),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<MostradorDeIT sesion={SESION} />);
    await screen.findByRole("grid", { name: "Equipos para el mostrador" });
    fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: "2099-11-20" } });
    fireEvent.click(screen.getByRole("button", { name: "Prestar" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Faltan la persona o la fecha de devolución");
    expect(screen.getByRole("button", { name: "Prestar" })).toBeTruthy();
  });
});
