import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

function simular(crear: () => Response) {
  const fetch = vi.fn(() => Promise.resolve(crear()));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos (HU-ACC-01)", () => {
  it("pide los equipos con el token de la sesión y enseña nombre, estado, persona y devolución", async () => {
    const fetch = simular(() =>
      respuesta([
        { id: "e1", nombre: "Monitor 02", estado: "disponible" },
        { id: "e2", nombre: "Portátil 07", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
      ]),
    );
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("Monitor 02")).toBeTruthy();
    expect(await screen.findByText("disponible")).toBeTruthy();
    expect(await screen.findByText("Portátil 07")).toBeTruthy();
    expect(await screen.findByText("prestado")).toBeTruthy();
    expect(await screen.findByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(await screen.findByText("2099-11-20")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("la tabla lleva la marca de prestamos.listarEquipos", async () => {
    simular(() => respuesta([{ id: "e1", nombre: "Monitor 02", estado: "disponible" }]));
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("Monitor 02")).toBeTruthy();
    expect(screen.getByRole("grid", { name: "Equipos" }).getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("sin equipos enseña la lista vacía con la misma marca", async () => {
    simular(() => respuesta([]));
    render(<Equipos sesion={SESION} />);
    const vacia = await screen.findByText("No hay equipos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("si la sesión no vale, enseña tal cual el mensaje de la API", async () => {
    simular(() => respuesta({ error: "Inicia sesión con Google." }, 401));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pantalla Equipos: ver los equipos y su estado (HU-EQU-02)", () => {
  it("enseña el equipo prestado con su persona y devolución, y el disponible sin ellas", async () => {
    simular(() =>
      respuesta([
        { id: "e2", nombre: "Monitor 02", estado: "disponible" },
        { id: "e1", nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
      ]),
    );
    render(<Equipos sesion={SESION} />);
    const prestado = (await screen.findByText("Portátil 07")).closest("[role=row]");
    expect(prestado?.textContent).toContain("prestado");
    expect(prestado?.textContent).toContain("ana.perez@empresa.com");
    expect(prestado?.textContent).toContain("2099-11-20");
    const disponible = (await screen.findByText("Monitor 02")).closest("[role=row]");
    expect(disponible?.textContent).toContain("disponible");
    expect(disponible?.textContent).not.toContain("@");
    expect(disponible?.textContent).not.toContain("2099-11-20");
  });

  it("sin equipos dados de alta enseña que no hay equipos", async () => {
    simular(() => respuesta([]));
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("No hay equipos.")).toBeTruthy();
    expect(screen.queryByRole("grid", { name: "Equipos" })).toBeNull();
  });
});

describe("pantallas del contexto prestamos", () => {
  it("la pantalla de equipos la ve cualquiera que haya iniciado sesión", () => {
    const equipos = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(equipos?.Componente).toBe(Equipos);
    expect(equipos?.visible).toBeUndefined();
  });
});
