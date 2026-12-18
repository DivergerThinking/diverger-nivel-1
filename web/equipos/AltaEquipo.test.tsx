import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { AltaEquipo } from "./AltaEquipo.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La API simulada: el alta responde `alta` y los vencidos responden `vencidos`. */
function simularApi(alta: Response, vencidos: Response = respuesta([])) {
  const fetch = vi.fn<typeof globalThis.fetch>((ruta) => Promise.resolve(ruta === "/api/equipos" ? alta : vencidos));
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

describe("pantalla Alta de equipos (HU-INV-01)", () => {
  it("da de alta el equipo con el token de la sesión y enseña su nombre y su estado", async () => {
    const fetch = simularApi(respuesta({ id: "e1", nombre: "Portátil 07", estado: "disponible" }, 201));
    render(<AltaEquipo sesion={SESION} />);
    darDeAlta("Portátil 07");
    const aviso = await screen.findByText(/Equipo «Portátil 07» dado de alta/);
    expect(aviso.textContent).toContain("disponible");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Portátil 07" }),
    });
  });

  it("enseña tal cual el error de un nombre repetido", async () => {
    simularApi(respuesta({ error: "Ya hay un equipo con ese nombre" }, 409));
    render(<AltaEquipo sesion={SESION} />);
    darDeAlta(" portátil 07 ");
    expect((await screen.findByRole("alert")).textContent).toBe("Ya hay un equipo con ese nombre");
  });

  it("enseña tal cual el error del nombre vacío", async () => {
    simularApi(respuesta({ error: "Falta el nombre del equipo" }, 400));
    render(<AltaEquipo sesion={SESION} />);
    fireEvent.submit(screen.getByRole("form", { name: "Dar de alta un equipo" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Falta el nombre del equipo");
  });

  it("enseña los préstamos vencidos, pedidos con el token de la sesión", async () => {
    const fetch = simularApi(respuesta({}, 201), respuesta([{ id: "e2", nombre: "Monitor 03", persona: "luis.gil@empresa.com", devolucion: "2020-11-20" }]));
    render(<AltaEquipo sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(tabla).findByText("Monitor 03")).toBeTruthy();
    expect(within(tabla).getByText("luis.gil@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2020-11-20")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("lleva las marcas del contrato de pantallas", async () => {
    simularApi(respuesta({}, 201));
    render(<AltaEquipo sesion={SESION} />);
    expect(screen.getByRole("form", { name: "Dar de alta un equipo" }).getAttribute("data-operacion")).toBe("equipos.crearEquipo");
    expect(screen.getByLabelText("Nombre del equipo").getAttribute("name")).toBe("nombre");
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("solo la ve quien puede leer los préstamos vencidos (IT)", async () => {
    const pantalla = pantallas.find((p) => p.id === "equipos-alta");
    const fetch = simularApi(respuesta({}, 201), respuesta({ error: "Solo IT puede hacer esto." }, 403));
    expect(await pantalla?.visible?.(SESION)).toBe(false);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
    simularApi(respuesta({}, 201), respuesta([]));
    expect(await pantalla?.visible?.(SESION)).toBe(true);
  });
});
