import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Vencidos } from "./Vencidos.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos", () => {
  it("enseña los vencidos en el orden de la API con su equipo, persona y devolución, con el token de la sesión", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "e2", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-11-10" },
          { id: "e1", nombre: "Portátil 07", persona: "lucia.gomez@empresa.com", devolucion: "2020-11-20" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Vencidos sesion={SESION} />);
    expect(await screen.findByText("Monitor 03")).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2020-11-20")).toBeTruthy();
    const celdas = screen.getAllByRole("row").map((fila) => fila.textContent);
    expect(celdas.findIndex((c) => c.includes("Monitor 03"))).toBeLessThan(celdas.findIndex((c) => c.includes("Portátil 07")));
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("enseña que no hay vencidos cuando la lista está vacía", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Vencidos sesion={SESION} />);
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
  });

  it("enseña el mensaje de la API tal cual cuando responde 403", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Vencidos sesion={SESION} />);
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Solo IT puede hacer esto.");
    });
  });
});
