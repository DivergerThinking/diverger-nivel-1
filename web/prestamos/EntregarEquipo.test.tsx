import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { EntregarEquipo } from "./EntregarEquipo.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };
const RESERVADOS = [{ id: "pc-07", nombre: "Portátil 07" }];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** Elige el Portátil 07 en la lista de reservados y después pulsa «Entregar». */
async function entregarPortatil() {
  fireEvent.click(screen.getByRole("button", { name: /Equipo reservado/ }));
  fireEvent.click(await screen.findByRole("option", { name: "Portátil 07" }));
  fireEvent.click(screen.getByRole("button", { name: "Entregar" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla de entregar un equipo reservado", () => {
  it("entrega el equipo elegido con el token de la sesión, y enseña a quién y hasta cuándo", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta({ id: "pc-07", nombre: "Portátil 07", estado: "prestado", persona: "luis.garcia@empresa.com", devolucion: "2099-11-20" }),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    const alEntregar = vi.fn();
    render(<EntregarEquipo sesion={SESION} reservados={RESERVADOS} alEntregar={alEntregar} />);
    await entregarPortatil();
    expect(await screen.findByText("Equipo entregado: Portátil 07, a luis.garcia@empresa.com hasta el 2099-11-20.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/entrega", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it" },
    });
    expect(alEntregar).toHaveBeenCalledTimes(1);
  });

  it("enseña el mensaje de error de la API tal cual y no recarga la lista", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "El equipo no está reservado" }, 409)));
    const alEntregar = vi.fn();
    render(<EntregarEquipo sesion={SESION} reservados={RESERVADOS} alEntregar={alEntregar} />);
    await entregarPortatil();
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está reservado");
    expect(alEntregar).not.toHaveBeenCalled();
  });
});
