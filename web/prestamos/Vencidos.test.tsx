import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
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

describe("pantalla de préstamos vencidos", () => {
  it("enseña cada vencido con su equipo, su persona y su devolución, con el token de la sesión", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "pr-02", nombre: "Proyector 02", persona: "eva.ruiz@empresa.com", devolucion: "2020-11-15" },
          { id: "mo-03", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Vencidos sesion={SESION} />);
    expect(await screen.findByText("Proyector 02")).toBeTruthy();
    expect(screen.getByText("eva.ruiz@empresa.com")).toBeTruthy();
    expect(screen.getByText("2020-11-15")).toBeTruthy();
    expect(screen.getByText("Monitor 03")).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2020-12-01")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", {
      method: "GET",
      headers: { authorization: "Bearer token-de-it" },
    });
  });

  it("enseña que no hay préstamos vencidos cuando la lista llega vacía", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Vencidos sesion={SESION} />);
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
  });

  it("enseña el mensaje de error de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Vencidos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });
});
