import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { AltaEquipo } from "./AltaEquipo.js";
import { pantallas } from "./index.js";

const IT: Sesion = { token: "token-de-soporte", persona: { email: "soporte@empresa.com", nombre: "Soporte" } };
const ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** Una API simulada que responde según la ruta: los vencidos con «vencidos» y el alta con «alta». */
function apiSimulada(vencidos: Response, alta: Response = respuesta({}, 500)) {
  return vi.fn((...[ruta]: [string, RequestInit?]) => Promise.resolve(ruta === "/api/prestamos/vencidos" ? vencidos : alta));
}

const VENCIDO = { id: "pr-1", nombre: "Proyector 01", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" };

function darDeAlta(nombre: string) {
  fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: nombre } });
  fireEvent.submit(screen.getByRole("form", { name: "Dar de alta un equipo" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Alta de equipos", () => {
  it("da de alta el equipo con el token de la sesión y enseña su id, nombre y estado disponible", async () => {
    const fetch = apiSimulada(respuesta([]), respuesta({ id: "eq-1", nombre: "Portátil 07", estado: "disponible" }, 201));
    vi.stubGlobal("fetch", fetch);
    render(<AltaEquipo sesion={IT} />);
    darDeAlta("Portátil 07");
    const tabla = await screen.findByRole("grid", { name: "Equipos dados de alta" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("eq-1")).toBeTruthy();
    expect(within(tabla).getByText("disponible")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "POST",
      headers: { authorization: "Bearer token-de-soporte", "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Portátil 07" }),
    });
  });

  it("enseña tal cual el 403 de la API a quien no es de IT (HU-ACC-02)", async () => {
    const soloIT = () => respuesta({ error: "Solo IT puede hacer esto." }, 403);
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(soloIT())));
    render(<AltaEquipo sesion={ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    darDeAlta("Monitor 03");
    await waitFor(() => {
      expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual(["Solo IT puede hacer esto.", "Solo IT puede hacer esto."]);
    });
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("enseña tal cual los errores de nombre de la API (HU-INV-01)", async () => {
    vi.stubGlobal("fetch", apiSimulada(respuesta([]), respuesta({ error: "Ya hay un equipo con ese nombre" }, 409)));
    render(<AltaEquipo sesion={IT} />);
    darDeAlta(" portátil 07 ");
    expect((await screen.findByRole("alert")).textContent).toBe("Ya hay un equipo con ese nombre");
  });

  it("enseña a IT los préstamos vencidos de GET /api/prestamos/vencidos, pedidos con su token (HU-ACC-02)", async () => {
    const fetch = apiSimulada(respuesta([VENCIDO]));
    vi.stubGlobal("fetch", fetch);
    render(<AltaEquipo sesion={IT} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(tabla).findByText("Proyector 01")).toBeTruthy();
    expect(within(tabla).getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2020-11-20")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-soporte" } });
  });

  it("sin préstamos vencidos lo dice, con la marca de su operación", async () => {
    vi.stubGlobal("fetch", apiSimulada(respuesta([])));
    render(<AltaEquipo sesion={IT} />);
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("lleva las marcas del contrato de pantallas", async () => {
    vi.stubGlobal("fetch", apiSimulada(respuesta([])));
    render(<AltaEquipo sesion={IT} />);
    const formulario = screen.getByRole("form", { name: "Dar de alta un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("equipos.crearEquipo");
    expect(screen.getByLabelText("Nombre").getAttribute("name")).toBe("nombre");
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
  });
});

describe("visibilidad de equipos-alta", () => {
  const alta = pantallas.find((p) => p.id === "equipos-alta");

  it("la ve IT: GET /api/prestamos/vencidos responde 200 con su token", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(await alta?.visible?.(IT)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-soporte" } });
  });

  it("no la ve quien recibe 403 de GET /api/prestamos/vencidos", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await alta?.visible?.(ANA)).toBe(false);
  });
});
