import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { App } from "../App.js";
import type { Sesion } from "../pantallas.js";
import type { BotonDeGoogle } from "../sesion.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-luis", persona: { email: "luis.gomez@empresa.com", nombre: "Luis Gómez" } };

const EQUIPOS = [
  { id: "eq-7", nombre: "Portátil 07", estado: "disponible" },
  { id: "eq-2", nombre: "Proyector 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("al abrirla lee los equipos con el token de la sesión y enseña su nombre, estado, persona y devolución", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta(EQUIPOS)));
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("Proyector 02")).toBeTruthy();
    expect(screen.getByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("disponible")).toBeTruthy();
    expect(screen.getByText("prestado")).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-11-20")).toBeTruthy();
    expect(screen.getByRole("grid", { name: "Equipos" }).getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-luis" } });
  });

  it("enseña el reservado con su persona y su devolución, y el disponible sin persona ni devolución (HU-SOL-01, criterios 2 y 3)", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        respuesta([
          { id: "eq-7", nombre: "Portátil 07", estado: "disponible" },
          { id: "eq-8", nombre: "Portátil 08", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    const reservado = (await within(tabla).findByText("Portátil 08")).closest('[role="row"]');
    expect(reservado?.textContent).toContain("reservado");
    expect(reservado?.textContent).toContain("luis.gomez@empresa.com");
    expect(reservado?.textContent).toContain("2099-11-20");
    const disponible = within(tabla).getByText("Portátil 07").closest('[role="row"]');
    expect(disponible?.textContent).toContain("disponible");
    expect(disponible?.textContent).not.toContain("@");
    expect(disponible?.textContent).not.toContain("2099");
  });

  it("sin equipos lo dice, con la marca de la operación", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Equipos sesion={SESION} />);
    const vacia = await screen.findByText("Todavía no hay equipos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("sin sesión válida enseña tal cual el 401 de la API", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("la ve cualquier persona con la sesión iniciada", () => {
    const pantalla = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(pantalla).toBeDefined();
    expect(pantalla?.visible).toBeUndefined();
  });

  it("un empleado sin sesión entra con su cuenta de Google «luis.gomez@empresa.com» y ve la lista de equipos (HU-ACC-01, criterio 6)", async () => {
    const fetch = vi.fn((ruta: string) => {
      if (ruta === "/api/config") return Promise.resolve(respuesta({ googleClientId: "cliente" }));
      if (ruta === "/api/yo") return Promise.resolve(respuesta(SESION.persona));
      if (ruta === "/api/equipos") return Promise.resolve(respuesta(EQUIPOS));
      return Promise.resolve(respuesta({ error: "No existe." }, 404));
    });
    vi.stubGlobal("fetch", fetch);
    const boton: BotonDeGoogle = (_elemento, _clientId, alEntrar) => {
      alEntrar("token-de-luis");
      return Promise.resolve();
    };
    render(<App botonDeGoogle={boton} pantallas={pantallas} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("Proyector 02")).toBeTruthy();
    expect(screen.getByText("Hola, Luis Gómez")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-luis" } });
  });
});
