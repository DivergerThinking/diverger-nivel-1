import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana Pérez" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

function simular(lista: Response) {
  const fetch = vi.fn(() => Promise.resolve(lista));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("enseña los equipos con su estado y, si está prestado, la persona y la devolución, pedidos con el token de la sesión", async () => {
    const fetch = simular(
      respuesta([
        { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
        { id: "pr-02", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
      ]),
    );
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("disponible")).toBeTruthy();
    expect(within(tabla).getByText("Proyector 02")).toBeTruthy();
    expect(within(tabla).getByText("prestado")).toBeTruthy();
    expect(within(tabla).getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2099-11-20")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("enseña un equipo disponible sin persona ni devolución y uno reservado con su persona y su devolución (HU-INV-02)", async () => {
    simular(
      respuesta([
        { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
        { id: "mo-02", nombre: "Monitor 02", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
      ]),
    );
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    const portatil = (await within(tabla).findByText("Portátil 07")).closest<HTMLElement>('[role="row"]');
    const monitor = within(tabla).getByText("Monitor 02").closest<HTMLElement>('[role="row"]');
    if (!portatil || !monitor) throw new Error("Faltan las filas de los equipos");
    expect(within(portatil).getByText("disponible")).toBeTruthy();
    expect(within(portatil).queryByText("ana.perez@empresa.com")).toBeNull();
    expect(within(portatil).queryByText("2099-11-20")).toBeNull();
    expect(within(monitor).getByText("reservado")).toBeTruthy();
    expect(within(monitor).getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(within(monitor).getByText("2099-11-20")).toBeTruthy();
  });

  it("sin equipos lo dice, con la marca de la operación", async () => {
    simular(respuesta([]));
    render(<Equipos sesion={SESION} />);
    const vacia = await screen.findByText("Todavía no hay equipos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("enseña tal cual el 401 de la API a quien no ha iniciado sesión con Google", async () => {
    simular(respuesta({ error: "Inicia sesión con Google." }, 401));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pantallas del contexto prestamos", () => {
  it("la de equipos la ve cualquiera con la sesión iniciada", () => {
    const equipos = pantallas.find((pantalla) => pantalla.id === "prestamos-equipos");
    expect(equipos?.titulo).toBe("Equipos");
    expect(equipos?.visible).toBeUndefined();
  });
});
