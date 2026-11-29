import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Historial } from "./Historial.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const EQUIPOS = [
  { id: "e1", nombre: "Portátil 07", estado: "prestado" },
  { id: "e2", nombre: "Monitor 03", estado: "disponible" },
];

/** Elige un equipo con el `<select>` oculto que React Aria mantiene en sincronía con el selector. */
async function elegir(id: string) {
  await screen.findByRole("button", { name: /Equipo/ });
  const nativo = document.querySelector("select");
  if (!nativo) throw new Error("No hay selector de equipos");
  fireEvent.change(nativo, { target: { value: id } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Historial de un equipo", () => {
  it("lista los equipos y, al elegir uno, enseña su historial en el orden de la API con el token de la sesión", async () => {
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(
        ruta === "/api/equipos"
          ? respuesta(EQUIPOS)
          : respuesta([
              { persona: "lucia.gomez@empresa.com", devolucion: "2099-11-20", estado: "prestado" },
              { persona: "ana.perez@empresa.com", devolucion: "2020-10-15", estado: "devuelto" },
            ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Historial sesion={SESION} />);
    await elegir("e1");
    expect(await screen.findByText("lucia.gomez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-11-20")).toBeTruthy();
    expect(screen.getByText("prestado")).toBeTruthy();
    expect(screen.getByText("devuelto")).toBeTruthy();
    const filas = screen.getAllByRole("row").map((fila) => fila.textContent);
    expect(filas.findIndex((f) => f.includes("lucia.gomez"))).toBeLessThan(filas.findIndex((f) => f.includes("ana.perez")));
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/historial", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("enseña que el equipo no tiene préstamos cuando el historial está vacío", async () => {
    vi.stubGlobal("fetch", (ruta: string) => Promise.resolve(ruta === "/api/equipos" ? respuesta(EQUIPOS) : respuesta([])));
    render(<Historial sesion={SESION} />);
    await elegir("e2");
    expect(await screen.findByText("Este equipo todavía no tiene préstamos.")).toBeTruthy();
  });

  it("enseña el mensaje de la API tal cual cuando el equipo no existe", async () => {
    vi.stubGlobal("fetch", (ruta: string) =>
      Promise.resolve(ruta === "/api/equipos" ? respuesta(EQUIPOS) : respuesta({ error: "No existe el equipo" }, 404)),
    );
    render(<Historial sesion={SESION} />);
    await elegir("e1");
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("No existe el equipo");
    });
  });

  it("enseña el mensaje de la API tal cual cuando responde 403", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Historial sesion={SESION} />);
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Solo IT puede hacer esto.");
    });
  });
});
