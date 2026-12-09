import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { PedirEquipo } from "./PedirEquipo.js";

const SESION: Sesion = { token: "token-de-luis", persona: { email: "luis.garcia@empresa.com", nombre: "Luis" } };
const DISPONIBLES = [{ id: "pc-07", nombre: "Portátil 07" }];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** Elige el Portátil 07 y pone la fecha de devolución, y después pulsa «Pedir». */
async function pedirPortatil(fecha: string) {
  fireEvent.click(screen.getByRole("button", { name: /Equipo/ }));
  fireEvent.click(await screen.findByRole("option", { name: "Portátil 07" }));
  fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: fecha } });
  fireEvent.click(screen.getByRole("button", { name: "Pedir" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla de pedir un equipo", () => {
  it("pide el equipo elegido con su fecha y el token de la sesión, y enseña la reserva", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta({ id: "pc-07", nombre: "Portátil 07", estado: "reservado", persona: "luis.garcia@empresa.com", devolucion: "2099-11-20" }, 201),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    const alPedir = vi.fn();
    render(<PedirEquipo sesion={SESION} disponibles={DISPONIBLES} alPedir={alPedir} />);
    await pedirPortatil("2099-11-20");
    expect(await screen.findByText("Equipo reservado: Portátil 07, para devolver el 2099-11-20.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-luis", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
    expect(alPedir).toHaveBeenCalledTimes(1);
  });

  it("enseña el mensaje de error de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "El equipo no está disponible" }, 409)));
    render(<PedirEquipo sesion={SESION} disponibles={DISPONIBLES} alPedir={vi.fn()} />);
    await pedirPortatil("2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está disponible");
  });

  it("enseña el mensaje de la API cuando la fecha de devolución ya ha pasado", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "La fecha de devolución ya ha pasado" }, 400)));
    const alPedir = vi.fn();
    render(<PedirEquipo sesion={SESION} disponibles={DISPONIBLES} alPedir={alPedir} />);
    await pedirPortatil("2020-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("La fecha de devolución ya ha pasado");
    expect(alPedir).not.toHaveBeenCalled();
  });
});
