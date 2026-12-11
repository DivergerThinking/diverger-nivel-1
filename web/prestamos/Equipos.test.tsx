import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION_ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("pide la lista con el token de la sesión y enseña cada equipo con su estado, persona y devolución", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
          { id: "pro-02", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
          { id: "mon-03", nombre: "Monitor 03", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION_ANA} />);
    // La tabla del kit puede aparecer antes que sus filas: se espera a la primera.
    await screen.findByRole("rowheader", { name: "Portátil 07" });
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    expect(tabla.textContent).toContain("Portátil 07");
    expect(tabla.textContent).toContain("disponible");
    expect(tabla.textContent).toContain("Proyector 02");
    expect(tabla.textContent).toContain("prestado");
    expect(tabla.textContent).toContain("Monitor 03");
    expect(tabla.textContent).toContain("reservado");
    expect(tabla.textContent).toContain("luis.gomez@empresa.com");
    expect(tabla.textContent).toContain("2099-11-20");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("sin equipos lo dice", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Equipos sesion={SESION_ANA} />);
    expect(await screen.findByText("No hay equipos dados de alta.")).toBeTruthy();
  });

  it("sin sesión válida enseña «Inicia sesión con Google.» tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Equipos sesion={SESION_ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pantallas de prestamos", () => {
  it("la de equipos la ve cualquiera con la sesión iniciada", () => {
    const equipos = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(equipos?.titulo).toBe("Equipos");
    expect(equipos?.visible).toBeUndefined();
  });
});
