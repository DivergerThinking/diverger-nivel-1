import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Mostrador } from "./Mostrador.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const EQUIPOS = [
  { id: "e1", nombre: "Portátil 07", estado: "reservado", persona: "lucia.gomez@empresa.com", devolucion: "2099-11-20" },
  { id: "e2", nombre: "Monitor 03", estado: "prestado", persona: "marcos.ruiz@empresa.com", devolucion: "2099-12-01" },
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Mostrador de IT", () => {
  it("enseña los equipos con su persona y su devolución y la acción de cada estado", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([...EQUIPOS, { id: "e3", nombre: "Proyector 02", estado: "disponible" }])));
    render(<Mostrador sesion={SESION} />);
    expect(await screen.findByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("marcos.ruiz@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-12-01")).toBeTruthy();
    expect(screen.getByText("Entregar")).toBeTruthy();
    expect(screen.getByText("Prestar")).toBeTruthy();
    expect(screen.getByText("Apuntar devolución")).toBeTruthy();
  });

  it("entrega un equipo reservado con el token de la sesión y recarga la lista", async () => {
    const fetch = vi.fn((_ruta: string, opciones: { method: string }) =>
      Promise.resolve(opciones.method === "POST" ? respuesta({ ...EQUIPOS[0], estado: "prestado" }) : respuesta(EQUIPOS)),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION} />);
    fireEvent.click(await screen.findByText("Entregar"));
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/entrega", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
    });
    await waitFor(() => {
      expect(fetch.mock.calls.filter(([ruta]) => ruta === "/api/equipos").length).toBe(2);
    });
  });

  it("apunta la devolución de un equipo prestado", async () => {
    const fetch = vi.fn((_ruta: string, opciones: { method: string }) =>
      Promise.resolve(opciones.method === "POST" ? respuesta({ id: "e2", nombre: "Monitor 03", estado: "disponible" }) : respuesta(EQUIPOS)),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION} />);
    fireEvent.click(await screen.findByText("Apuntar devolución"));
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith("/api/equipos/e2/devolucion", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
    });
  });

  it("enseña el mensaje de la API tal cual cuando falla la operación", async () => {
    vi.stubGlobal("fetch", (_ruta: string, opciones: { method: string }) =>
      Promise.resolve(opciones.method === "POST" ? respuesta({ error: "Solo IT puede hacer esto." }, 403) : respuesta(EQUIPOS)),
    );
    render(<Mostrador sesion={SESION} />);
    fireEvent.click(await screen.findByText("Entregar"));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Solo IT puede hacer esto.");
    });
  });

  it("enseña «El equipo no está reservado» cuando la entrega responde 409", async () => {
    vi.stubGlobal("fetch", (_ruta: string, opciones: { method: string }) =>
      Promise.resolve(opciones.method === "POST" ? respuesta({ error: "El equipo no está reservado" }, 409) : respuesta(EQUIPOS)),
    );
    render(<Mostrador sesion={SESION} />);
    fireEvent.click(await screen.findByText("Entregar"));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("El equipo no está reservado");
    });
  });

  it("enseña el mensaje de la API tal cual si no puede cargar la lista", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Mostrador sesion={SESION} />);
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Inicia sesión con Google.");
    });
  });
});
