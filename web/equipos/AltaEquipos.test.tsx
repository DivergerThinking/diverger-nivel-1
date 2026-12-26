import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { AltaEquipos } from "./AltaEquipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La API simulada: los vencidos con GET /api/prestamos/vencidos y el alta con POST /api/equipos. */
function simular(vencidos: () => Response, alta: () => Response = () => respuesta({ error: "No esperada" }, 500)) {
  const fetch = vi.fn((ruta: string) => Promise.resolve(ruta === "/api/prestamos/vencidos" ? vencidos() : alta()));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function darDeAlta(nombre: string) {
  fireEvent.change(screen.getByLabelText("Nombre del equipo"), { target: { value: nombre } });
  fireEvent.submit(screen.getByRole("form", { name: "Dar de alta un equipo" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Alta de equipos", () => {
  it("da de alta el equipo con el token de la sesión y enseña su id, nombre y estado", async () => {
    const fetch = simular(
      () => respuesta([]),
      () => respuesta({ id: "eq-1", nombre: "Portátil 07", estado: "disponible" }, 201),
    );
    render(<AltaEquipos sesion={SESION} />);
    expect(screen.getByRole("form", { name: "Dar de alta un equipo" }).getAttribute("data-operacion")).toBe("equipos.crearEquipo");
    expect(screen.getByLabelText("Nombre del equipo").getAttribute("name")).toBe("nombre");
    darDeAlta("Portátil 07");
    expect(await screen.findByText("eq-1")).toBeTruthy();
    expect(screen.getByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("disponible")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Equipo dado de alta.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Portátil 07" }),
    });
  });

  it("al abrirla lee los préstamos vencidos con el token de la sesión y los enseña con su marca", async () => {
    const fetch = simular(() => respuesta([{ id: "eq-9", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" }]));
    render(<AltaEquipos sesion={SESION} />);
    expect(await screen.findByText("Monitor 03")).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2020-11-20")).toBeTruthy();
    expect(screen.getByRole("grid", { name: "Préstamos vencidos" }).getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin préstamos vencidos lo dice, con la marca de la operación", async () => {
    simular(() => respuesta([]));
    render(<AltaEquipos sesion={SESION} />);
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("enseña tal cual el 403 a una cuenta que no es de IT", async () => {
    const soloIt = () => respuesta({ error: "Solo IT puede hacer esto." }, 403);
    simular(soloIt);
    render(<AltaEquipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  it("el alta enseña tal cual el 403 de una cuenta que no es de IT", async () => {
    simular(
      () => respuesta([]),
      () => respuesta({ error: "Solo IT puede hacer esto." }, 403),
    );
    render(<AltaEquipos sesion={SESION} />);
    await screen.findByText("No hay préstamos vencidos.");
    darDeAlta("Portátil 07");
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  it("enseña tal cual los errores de validación de la API", async () => {
    simular(
      () => respuesta([]),
      () => respuesta({ error: "Ya hay un equipo con ese nombre" }, 409),
    );
    render(<AltaEquipos sesion={SESION} />);
    await screen.findByText("No hay préstamos vencidos.");
    darDeAlta(" portátil 07 ");
    expect((await screen.findByRole("alert")).textContent).toBe("Ya hay un equipo con ese nombre");
  });

  it("solo la ve quien puede leer los préstamos vencidos, es decir, IT", async () => {
    const pantalla = pantallas.find((p) => p.id === "equipos-alta");
    const fetch = vi.fn(() => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    vi.stubGlobal("fetch", fetch);
    expect(await pantalla?.visible?.(SESION)).toBe(false);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    expect(await pantalla?.visible?.(SESION)).toBe(true);
  });
});
