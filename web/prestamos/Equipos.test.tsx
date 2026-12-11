import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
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

  it("la pantalla la ve cualquiera con la sesión iniciada", () => {
    const [equipos] = pantallas;
    expect(equipos?.id).toBe("prestamos-equipos");
    expect(equipos?.visible).toBeUndefined();
  });
});
