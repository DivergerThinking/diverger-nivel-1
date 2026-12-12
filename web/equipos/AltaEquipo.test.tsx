import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { AltaEquipo } from "./AltaEquipo.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it1@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La API simulada: los vencidos responden con la lista dada, y el alta con su cuerpo y su código. */
function simular(alta: { cuerpo: unknown; status: number }, vencidos: unknown[] = []) {
  const fetch = vi.fn((ruta: string) =>
    Promise.resolve(ruta === "/api/prestamos/vencidos" ? respuesta(vencidos) : respuesta(alta.cuerpo, alta.status)),
  );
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
  it("lleva las marcas del contrato de pantallas", async () => {
    simular({ cuerpo: {}, status: 201 });
    render(<AltaEquipo sesion={SESION} />);
    expect(screen.getByRole("form", { name: "Dar de alta un equipo" }).getAttribute("data-operacion")).toBe("equipos.crearEquipo");
    expect(screen.getByLabelText("Nombre del equipo").getAttribute("name")).toBe("nombre");
    expect((await screen.findByText("No hay préstamos vencidos.")).getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("enseña los préstamos vencidos, pedidos con el token de la sesión", async () => {
    const fetch = simular({ cuerpo: {}, status: 201 }, [{ id: "eq-9", nombre: "Monitor 03", persona: "empleado2@empresa.com", devolucion: "2020-11-20" }]);
    render(<AltaEquipo sesion={SESION} />);
    expect(await screen.findByText("Monitor 03")).toBeTruthy();
    expect(screen.getByText("empleado2@empresa.com")).toBeTruthy();
    expect(screen.getByText("2020-11-20")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("enseña tal cual el error de los vencidos", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<AltaEquipo sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  it("da de alta el equipo con el token de la sesión y enseña su id, nombre y estado", async () => {
    const fetch = simular({ cuerpo: { id: "eq-1", nombre: "Portátil 07", estado: "disponible" }, status: 201 });
    render(<AltaEquipo sesion={SESION} />);
    darDeAlta("Portátil 07");
    expect(await screen.findByText("eq-1")).toBeTruthy();
    expect(screen.getByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("disponible")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Portátil 07" }),
    });
  });

  it("enseña tal cual el 403 de quien no es de IT", async () => {
    simular({ cuerpo: { error: "Solo IT puede hacer esto." }, status: 403 });
    render(<AltaEquipo sesion={SESION} />);
    darDeAlta("Portátil 07");
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  it("enseña tal cual el nombre vacío y el repetido", async () => {
    simular({ cuerpo: { error: "Falta el nombre del equipo" }, status: 400 });
    render(<AltaEquipo sesion={SESION} />);
    darDeAlta("");
    expect((await screen.findByRole("alert")).textContent).toBe("Falta el nombre del equipo");
    cleanup();

    simular({ cuerpo: { error: "Ya hay un equipo con ese nombre" }, status: 409 });
    render(<AltaEquipo sesion={SESION} />);
    darDeAlta(" portátil 07 ");
    expect((await screen.findByRole("alert")).textContent).toBe("Ya hay un equipo con ese nombre");
  });
});

describe("pantallas del contexto equipos", () => {
  const alta = pantallas.find((p) => p.id === "equipos-alta");

  it("solo enseña el alta a quien puede ver los préstamos vencidos (IT)", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(await alta?.visible?.(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("no enseña el alta a quien recibe 403", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await alta?.visible?.(SESION)).toBe(false);
  });
});
