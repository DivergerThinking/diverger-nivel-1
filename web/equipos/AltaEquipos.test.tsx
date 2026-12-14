import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { AltaEquipos } from "./AltaEquipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** Simula la API: el alta responde `alta` y los vencidos responden `vencidos`. */
function simular(alta: () => Response, vencidos: () => Response = () => respuesta([])) {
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
  it("da de alta el equipo con el token de la sesión y enseña el equipo creado disponible", async () => {
    const fetch = simular(() => respuesta({ id: "e1", nombre: "Portátil 07", estado: "disponible" }, 201));
    render(<AltaEquipos sesion={SESION} />);
    darDeAlta("Portátil 07");
    const aviso = await screen.findByRole("status");
    expect(await within(aviso).findByText("Portátil 07")).toBeTruthy();
    expect(aviso.textContent).toContain("disponible");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Portátil 07" }),
    });
  });

  it("lleva las marcas del contrato de pantallas", async () => {
    simular(() => respuesta({}));
    const { container } = render(<AltaEquipos sesion={SESION} />);
    const formulario = screen.getByRole("form", { name: "Dar de alta un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("equipos.crearEquipo");
    expect(screen.getByLabelText("Nombre del equipo").getAttribute("name")).toBe("nombre");
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(container.querySelector('[data-operacion="prestamos.listarVencidos"]')).toBe(vacia);
  });

  it("enseña los préstamos vencidos, pedidos con el token de la sesión", async () => {
    const fetch = simular(
      () => respuesta({}),
      () => respuesta([{ id: "e2", nombre: "Proyector 01", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" }]),
    );
    render(<AltaEquipos sesion={SESION} />);
    expect(await screen.findByText("Proyector 01")).toBeTruthy();
    expect(await screen.findByText("ana.perez@empresa.com")).toBeTruthy();
    expect(await screen.findByText("2020-11-20")).toBeTruthy();
    expect(screen.getByRole("grid", { name: "Préstamos vencidos" }).getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("enseña tal cual el error de la API cuando la cuenta no es de IT", async () => {
    simular(
      () => respuesta({ error: "Solo IT puede hacer esto." }, 403),
      () => respuesta({ error: "Solo IT puede hacer esto." }, 403),
    );
    render(<AltaEquipos sesion={SESION} />);
    darDeAlta("Portátil 07");
    await vi.waitFor(() => {
      expect(screen.getAllByRole("alert").map((aviso) => aviso.textContent)).toEqual([
        "Solo IT puede hacer esto.",
        "Solo IT puede hacer esto.",
      ]);
    });
  });

  it("enseña tal cual el error de la API si falta el nombre", async () => {
    simular(() => respuesta({ error: "Falta el nombre del equipo" }, 400));
    render(<AltaEquipos sesion={SESION} />);
    darDeAlta("");
    expect((await screen.findByRole("alert")).textContent).toBe("Falta el nombre del equipo");
  });

  it("enseña tal cual el error de la API si el nombre se repite", async () => {
    simular(() => respuesta({ error: "Ya hay un equipo con ese nombre" }, 409));
    render(<AltaEquipos sesion={SESION} />);
    darDeAlta(" portátil 07 ");
    expect((await screen.findByRole("alert")).textContent).toBe("Ya hay un equipo con ese nombre");
  });
});

describe("pantallas del contexto equipos (HU-ACC-02)", () => {
  const alta = pantallas.find((p) => p.id === "equipos-alta");

  it("la pantalla de alta solo la ve quien puede leer los préstamos vencidos", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(await alta?.visible?.(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("una empleada que recibe 403 no la ve", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    const ana: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };
    expect(await alta?.visible?.(ana)).toBe(false);
  });
});
