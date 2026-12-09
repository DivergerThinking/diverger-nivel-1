import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { PrestarEquipo } from "./PrestarEquipo.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };
const DISPONIBLES = [{ id: "pc-07", nombre: "Portátil 07" }];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** Elige el Portátil 07, escribe la persona y la fecha de devolución, y después pulsa «Prestar». */
async function prestarPortatil(persona: string, fecha: string) {
  fireEvent.click(screen.getByRole("button", { name: /Equipo disponible/ }));
  fireEvent.click(await screen.findByRole("option", { name: "Portátil 07" }));
  fireEvent.change(screen.getByLabelText("Persona"), { target: { value: persona } });
  fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: fecha } });
  fireEvent.click(screen.getByRole("button", { name: "Prestar" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla de prestar un equipo en el mostrador", () => {
  it("presta el equipo elegido a la persona indicada con su fecha y el token de la sesión, y enseña a quién y hasta cuándo", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta({ id: "pc-07", nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, 201),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    const alPrestar = vi.fn();
    render(<PrestarEquipo sesion={SESION} disponibles={DISPONIBLES} alPrestar={alPrestar} />);
    await prestarPortatil("ana.perez@empresa.com", "2099-11-20");
    expect(await screen.findByText("Equipo prestado: Portátil 07, a ana.perez@empresa.com hasta el 2099-11-20.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/prestamo", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }),
    });
    expect(alPrestar).toHaveBeenCalledTimes(1);
  });

  it("enseña el mensaje de error de la API tal cual y no recarga la lista", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "El equipo no está disponible" }, 409)));
    const alPrestar = vi.fn();
    render(<PrestarEquipo sesion={SESION} disponibles={DISPONIBLES} alPrestar={alPrestar} />);
    await prestarPortatil("ana.perez@empresa.com", "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está disponible");
    expect(alPrestar).not.toHaveBeenCalled();
  });
});
