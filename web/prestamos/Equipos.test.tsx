import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-lucia", persona: { email: "lucia.gomez@empresa.com", nombre: "Lucía" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("pide la lista con el token de la sesión y enseña cada equipo con su estado, su persona y su devolución", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "e1", nombre: "Portátil 07", estado: "disponible" },
          { id: "e2", nombre: "Proyector 02", estado: "reservado", persona: "marcos.ruiz@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("disponible")).toBeTruthy();
    expect(screen.getByText("Proyector 02")).toBeTruthy();
    expect(screen.getByText("reservado")).toBeTruthy();
    expect(screen.getByText("marcos.ruiz@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-11-20")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-lucia" } });
  });

  it("enseña que no hay equipos con una lista vacía", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("Todavía no hay equipos.")).toBeTruthy();
  });

  it("enseña el mensaje de la API tal cual y ningún equipo con un 401", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Equipos sesion={SESION} />);
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Inicia sesión con Google.");
    });
    expect(screen.queryByRole("grid")).toBeNull();
  });
});

describe("pantalla Equipos: pedir un equipo", () => {
  const DISPONIBLE = { id: "e1", nombre: "Portátil 07", estado: "disponible" };
  const RESERVADO = { ...DISPONIBLE, estado: "reservado", persona: "lucia.gomez@empresa.com", devolucion: "2099-11-20" };

  it("solo ofrece pedir los equipos disponibles", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([DISPONIBLE, { ...RESERVADO, id: "e2", nombre: "Proyector 02" }])));
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("Pedir Portátil 07")).toBeTruthy();
    expect(screen.queryByText("Pedir Proyector 02")).toBeNull();
  });

  it("pide el equipo con la fecha y el token de la sesión y enseña la lista actualizada", async () => {
    let pedido = false;
    const fetch = vi.fn((_ruta: string, opciones: { method: string }) => {
      if (opciones.method === "POST") {
        pedido = true;
        return Promise.resolve(respuesta(RESERVADO, 201));
      }
      return Promise.resolve(respuesta([pedido ? RESERVADO : DISPONIBLE]));
    });
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    const boton = await screen.findByText("Pedir Portátil 07");
    fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: "2099-11-20" } });
    fireEvent.click(boton);
    expect(await screen.findByText("reservado")).toBeTruthy();
    expect(screen.getByText("lucia.gomez@empresa.com")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-lucia", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
    expect(screen.queryByText("Pedir Portátil 07")).toBeNull();
  });

  it.each([
    [400, "Falta la fecha de devolución"],
    [400, "La fecha de devolución no es válida"],
    [400, "La fecha de devolución ya ha pasado"],
    [409, "El equipo no está disponible"],
    [404, "No existe el equipo"],
  ])("enseña el mensaje de la API tal cual con un %i", async (status, mensaje) => {
    vi.stubGlobal("fetch", (_ruta: string, opciones: { method: string }) =>
      Promise.resolve(opciones.method === "POST" ? respuesta({ error: mensaje }, status) : respuesta([DISPONIBLE])),
    );
    render(<Equipos sesion={SESION} />);
    fireEvent.click(await screen.findByText("Pedir Portátil 07"));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe(mensaje);
    });
  });
});

describe("pantallas del contexto prestamos", () => {
  it("lista la pantalla de equipos para cualquier persona y el mostrador, los vencidos y el historial solo para IT", () => {
    expect(pantallas.map((p) => p.id)).toEqual(["prestamos-equipos", "prestamos-mostrador", "prestamos-vencidos", "prestamos-historial"]);
    expect(pantallas[0]?.visible).toBeUndefined();
    expect(pantallas[1]?.visible).toBeDefined();
    expect(pantallas[2]?.visible).toBeDefined();
    expect(pantallas[3]?.visible).toBeDefined();
  });

  it("enseña el mostrador solo si la API deja ver los vencidos", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await pantallas[1]?.visible?.(SESION)).toBe(false);
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    expect(await pantallas[1]?.visible?.(SESION)).toBe(true);
  });
});
