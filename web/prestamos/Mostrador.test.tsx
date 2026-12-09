import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Mostrador } from "./Mostrador.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@example.com", nombre: "IT" } };

const LISTA = [
  { id: "e1", nombre: "Monitor 03", estado: "disponible" },
  { id: "e2", nombre: "Proyector 02", estado: "reservado", persona: "luis@example.com", devolucion: "2099-11-20" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

async function prestar(correo: string, fecha: string) {
  fireEvent.click(await screen.findByRole("button", { name: "Prestar Monitor 03" }));
  if (correo !== "") fireEvent.change(screen.getByLabelText("Correo de la persona"), { target: { value: correo } });
  if (fecha !== "") fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: fecha } });
  fireEvent.click(screen.getByRole("button", { name: "Prestar" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamo en el mostrador", () => {
  it("enseña solo los equipos disponibles, pedidos con el token de la sesión", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta(LISTA)));
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION} />);
    expect(await screen.findByRole("button", { name: "Prestar Monitor 03" })).toBeTruthy();
    expect(screen.queryByText("Proyector 02")).toBeNull();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin equipos disponibles lo dice", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([LISTA[1]])));
    render(<Mostrador sesion={SESION} />);
    expect(await screen.findByText("No hay equipos disponibles.")).toBeTruthy();
  });

  it("presta con el token, la persona y la fecha, y enseña el aviso y la lista nueva", async () => {
    const prestado = { id: "e1", nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
    const listas = [respuesta(LISTA), respuesta([prestado, LISTA[1]])];
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(ruta === "/api/equipos/e1/prestamo" ? respuesta(prestado, 201) : (listas.shift() ?? respuesta([]))),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION} />);
    await prestar("ana.perez@empresa.com", "2099-11-20");
    expect(await screen.findByText("Monitor 03 prestado a ana.perez@empresa.com hasta el 2099-11-20.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/prestamo", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }),
    });
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Prestar Monitor 03" })).toBeNull();
    });
  });

  it.each([
    [400, "Faltan la persona o la fecha de devolución", "", "2099-11-20"],
    [400, "Faltan la persona o la fecha de devolución", "ana.perez@empresa.com", ""],
    [400, "La fecha de devolución no es válida", "ana.perez@empresa.com", "2099-02-30"],
    [409, "El equipo no está disponible", "ana.perez@empresa.com", "2099-11-20"],
    [403, "Solo IT puede hacer esto.", "ana.perez@empresa.com", "2099-11-20"],
    [404, "No existe el equipo", "ana.perez@empresa.com", "2099-11-20"],
  ])("con un %i enseña «%s» tal cual", async (status, mensaje, correo, fecha) => {
    vi.stubGlobal("fetch", (ruta: string) =>
      Promise.resolve(ruta === "/api/equipos" ? respuesta(LISTA) : respuesta({ error: mensaje }, status)),
    );
    render(<Mostrador sesion={SESION} />);
    await prestar(correo, fecha);
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });

  it("enseña «Inicia sesión con Google.» tal cual cuando la lista responde 401", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Mostrador sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pantallas de prestamos", () => {
  it("la del mostrador solo la ve quien puede ver los vencidos (IT)", async () => {
    const mostrador = pantallas.find((p) => p.id === "prestamos-mostrador");
    expect(mostrador?.visible).toBeDefined();
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(ruta === "/api/prestamos/vencidos" ? respuesta({ error: "Solo IT puede hacer esto." }, 403) : respuesta([])),
    );
    vi.stubGlobal("fetch", fetch);
    expect(await mostrador?.visible?.(SESION)).toBe(false);
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    expect(await mostrador?.visible?.(SESION)).toBe(true);
  });
});
