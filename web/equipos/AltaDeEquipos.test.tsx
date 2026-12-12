import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { AltaDeEquipos } from "./AltaDeEquipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-inventario", persona: { email: "inventario@empresa.com", nombre: "Inventario" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La API simulada: los vencidos responden con `vencidos` y el alta con `alta`. */
function apiFalsa(alta: Response, vencidos: Response = respuesta([])) {
  return vi.fn((ruta: string) => Promise.resolve(ruta === "/api/prestamos/vencidos" ? vencidos : alta));
}

async function darDeAlta(nombre: string) {
  fireEvent.change(await screen.findByLabelText("Nombre"), { target: { value: nombre } });
  fireEvent.submit(screen.getByRole("form", { name: "Dar de alta un equipo" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Alta de equipos", () => {
  it("da de alta el equipo con el token de la sesión y enseña su id, nombre y estado", async () => {
    const fetch = apiFalsa(respuesta({ id: "eq-1", nombre: "Portátil 07", estado: "disponible" }, 201));
    vi.stubGlobal("fetch", fetch);
    render(<AltaDeEquipos sesion={SESION} />);
    await darDeAlta("Portátil 07");
    expect(await screen.findByText("disponible")).toBeTruthy();
    expect(screen.getByText("eq-1")).toBeTruthy();
    expect(screen.getByText("Portátil 07")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "POST",
      headers: { authorization: "Bearer token-de-inventario", "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Portátil 07" }),
    });
  });

  it("enseña los préstamos vencidos, pedidos con el token de la sesión", async () => {
    const vencidos = [{ id: "eq-2", nombre: "Proyector 02", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" }];
    const fetch = apiFalsa(respuesta({}), respuesta(vencidos));
    vi.stubGlobal("fetch", fetch);
    render(<AltaDeEquipos sesion={SESION} />);
    expect(await screen.findByText("Proyector 02")).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2020-11-20")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-inventario" } });
  });

  it("lleva las marcas del contrato de pantallas", async () => {
    vi.stubGlobal("fetch", apiFalsa(respuesta({})));
    const { container } = render(<AltaDeEquipos sesion={SESION} />);
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
    expect(container.querySelector('[data-operacion="equipos.crearEquipo"]')).toBeTruthy();
    expect(container.querySelector('[data-operacion="prestamos.listarVencidos"]')).toBeTruthy();
    expect(container.querySelector('input[name="nombre"]')).toBeTruthy();
  });

  it("a una cuenta que no es de IT le enseña el 403 de la API tal cual y no le deja dar de alta", async () => {
    vi.stubGlobal("fetch", apiFalsa(respuesta({}), respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<AltaDeEquipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("form", { name: "Dar de alta un equipo" })).toBeNull();
  });

  it.each([
    ["Solo IT puede hacer esto.", 403],
    ["Falta el nombre del equipo", 400],
    ["Ya hay un equipo con ese nombre", 409],
  ])("enseña el error del alta tal cual: %s", async (mensaje, status) => {
    vi.stubGlobal("fetch", apiFalsa(respuesta({ error: mensaje }, status)));
    render(<AltaDeEquipos sesion={SESION} />);
    await darDeAlta("Portátil 07");
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });
});

describe("pantallas del contexto equipos", () => {
  const alta = pantallas.find((p) => p.id === "equipos-alta");

  it("la alta de equipos solo la ve quien puede ver los vencidos (IT)", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(await alta?.visible?.(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-inventario" } });
  });

  it("no la ve una cuenta que no es de IT (403)", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await alta?.visible?.(SESION)).toBe(false);
  });
});
