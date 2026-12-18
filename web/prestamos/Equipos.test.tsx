import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-ana", persona: { email: "ana.lopez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

function simularApi(equipos: Response) {
  const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(equipos));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos (HU-ACC-01)", () => {
  it("pide los equipos con el token de la sesión y los enseña con su estado, persona y devolución", async () => {
    const fetch = simularApi(respuesta([
      { id: "e1", nombre: "Portátil 07", estado: "disponible" },
      { id: "e2", nombre: "Proyector 02", estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2099-11-20" },
    ]));
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("disponible")).toBeTruthy();
    expect(within(tabla).getByText("Proyector 02")).toBeTruthy();
    expect(within(tabla).getByText("prestado")).toBeTruthy();
    expect(within(tabla).getByText("luis.gil@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2099-11-20")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("sin equipos enseña la lista vacía con la marca de la operación", async () => {
    simularApi(respuesta([]));
    render(<Equipos sesion={SESION} />);
    const vacia = await screen.findByText("No hay equipos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("enseña tal cual el error de la API cuando la sesión no vale", async () => {
    simularApi(respuesta({ error: "Inicia sesión con Google." }, 401));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });

  it("enseña el «Portátil 07» disponible sin persona ni fecha de devolución (HU-INV-02)", async () => {
    simularApi(respuesta([
      { id: "e1", nombre: "Portátil 07", estado: "disponible" },
      { id: "e2", nombre: "Proyector 02", estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2099-11-20" },
    ]));
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    const portatil = (await within(tabla).findByText("Portátil 07")).closest<HTMLElement>('[role="row"]');
    const proyector = within(tabla).getByText("Proyector 02").closest<HTMLElement>('[role="row"]');
    if (!portatil || !proyector) throw new Error("No están las filas de los equipos");
    expect(within(portatil).getAllByRole("gridcell").map((c) => c.textContent)).toEqual(["disponible", "", ""]);
    expect(within(proyector).getAllByRole("gridcell").map((c) => c.textContent)).toEqual(["prestado", "luis.gil@empresa.com", "2099-11-20"]);
  });

  it("la ve cualquier persona con la sesión iniciada", () => {
    const pantalla = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(pantalla?.titulo).toBe("Equipos");
    expect(pantalla?.visible).toBeUndefined();
  });
});
