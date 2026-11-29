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

  it.each([
    ["El equipo no está prestado", 409],
    ["No existe el equipo", 404],
  ])("enseña «%s» cuando apuntar la devolución responde %i", async (mensaje, status) => {
    vi.stubGlobal("fetch", (_ruta: string, opciones: { method: string }) =>
      Promise.resolve(opciones.method === "POST" ? respuesta({ error: mensaje }, status) : respuesta(EQUIPOS)),
    );
    render(<Mostrador sesion={SESION} />);
    fireEvent.click(await screen.findByText("Apuntar devolución"));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe(mensaje);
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

  it("presta un equipo disponible con la persona y la devolución, con el token de la sesión", async () => {
    const DISPONIBLE = { id: "e3", nombre: "Monitor 03", estado: "disponible" };
    const fetch = vi.fn((_ruta: string, opciones: { method: string }) =>
      Promise.resolve(
        opciones.method === "POST"
          ? respuesta({ ...DISPONIBLE, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, 201)
          : respuesta([DISPONIBLE]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION} />);
    await screen.findByText("Monitor 03");
    fireEvent.change(screen.getByLabelText("Persona del préstamo"), { target: { value: "ana.perez@empresa.com" } });
    fireEvent.change(screen.getByLabelText("Fecha de devolución del préstamo"), { target: { value: "2099-11-20" } });
    fireEvent.click(screen.getByText("Prestar"));
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith("/api/equipos/e3/prestamo", {
        method: "POST",
        headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
        body: JSON.stringify({ persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }),
      });
    });
    await waitFor(() => {
      expect(fetch.mock.calls.filter(([ruta]) => ruta === "/api/equipos").length).toBe(2);
    });
  });

  it.each([
    ["Faltan la persona o la fecha de devolución", 400],
    ["La fecha de devolución no es válida", 400],
    ["El equipo no está disponible", 409],
    ["No existe el equipo", 404],
  ])("enseña «%s» cuando prestar responde %i", async (mensaje, status) => {
    vi.stubGlobal("fetch", (_ruta: string, opciones: { method: string }) =>
      Promise.resolve(
        opciones.method === "POST" ? respuesta({ error: mensaje }, status) : respuesta([{ id: "e3", nombre: "Monitor 03", estado: "disponible" }]),
      ),
    );
    render(<Mostrador sesion={SESION} />);
    fireEvent.click(await screen.findByText("Prestar"));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe(mensaje);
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
