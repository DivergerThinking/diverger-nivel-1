import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("pide la lista con el token de la sesión y enseña nombre, estado, persona y devolución", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "e1", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
          { id: "e2", nombre: "Monitor 03", estado: "disponible" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(tabla.textContent).toContain("Portátil 07");
    expect(tabla.textContent).toContain("reservado");
    expect(tabla.textContent).toContain("ana.perez@empresa.com");
    expect(tabla.textContent).toContain("2099-11-20");
    expect(tabla.textContent).toContain("Monitor 03");
    expect(tabla.textContent).toContain("disponible");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("sin equipos lo dice", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("No hay equipos dados de alta.")).toBeTruthy();
  });

  it("sin sesión válida enseña el mensaje de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });

  it("HU-SOL-01 criterio 1: enseña «Portátil 07» disponible y «Proyector 02» prestado a luis.gomez@empresa.com con devolución 2099-11-20", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        respuesta([
          { id: "e1", nombre: "Portátil 07", estado: "disponible" },
          { id: "e2", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    const filas = within(tabla).getAllByRole("row");
    const portatil = filas.find((fila) => fila.textContent.includes("Portátil 07"));
    const proyector = filas.find((fila) => fila.textContent.includes("Proyector 02"));
    expect(portatil?.textContent).toContain("disponible");
    expect(portatil?.textContent).not.toContain("@");
    expect(proyector?.textContent).toContain("prestado");
    expect(proyector?.textContent).toContain("luis.gomez@empresa.com");
    expect(proyector?.textContent).toContain("2099-11-20");
  });

  it("HU-SOL-01 criterio 2: sin sesión enseña «Inicia sesión con Google.» y ningún equipo", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
    expect(screen.queryByRole("grid", { name: "Equipos" })).toBeNull();
  });

  it("la pantalla la ve cualquiera con la sesión iniciada", () => {
    const [equipos] = pantallas;
    expect(equipos?.id).toBe("prestamos-equipos");
    expect(equipos?.visible).toBeUndefined();
  });
});
