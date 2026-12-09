import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@example.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("pide los equipos con el token de la sesión y enseña nombre, estado, persona y fecha", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "e1", nombre: "Portátil 07", estado: "disponible" },
          { id: "e2", nombre: "Proyector 02", estado: "reservado", persona: "luis@example.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("disponible")).toBeTruthy();
    expect(screen.getByText("Proyector 02")).toBeTruthy();
    expect(screen.getByText("reservado")).toBeTruthy();
    expect(screen.getByText("luis@example.com")).toBeTruthy();
    expect(screen.getByText("2099-11-20")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("sin equipos lo dice", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("Todavía no hay equipos.")).toBeTruthy();
  });

  it("enseña «Inicia sesión con Google.» tal cual cuando la API responde 401", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pedir un equipo en la pantalla Equipos", () => {
  const LISTA = [
    { id: "e1", nombre: "Portátil 07", estado: "disponible" },
    { id: "e2", nombre: "Proyector 02", estado: "reservado", persona: "luis@example.com", devolucion: "2099-11-20" },
  ];

  async function pedir(fecha: string) {
    fireEvent.click(await screen.findByRole("button", { name: "Pedir Portátil 07" }));
    if (fecha !== "") fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: fecha } });
    fireEvent.click(screen.getByRole("button", { name: "Pedir" }));
  }

  it("solo ofrece pedir los equipos disponibles", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta(LISTA)));
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByRole("button", { name: "Pedir Portátil 07" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Pedir Proyector 02" })).toBeNull();
  });

  it("llama a la solicitud con el token y la fecha, y enseña la reserva y la lista nueva", async () => {
    const reservado = { id: "e1", nombre: "Portátil 07", estado: "reservado", persona: SESION.persona.email, devolucion: "2099-11-20" };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(respuesta(LISTA))
      .mockResolvedValueOnce(respuesta(reservado, 201))
      .mockResolvedValueOnce(respuesta([reservado, LISTA[1]]));
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    await pedir("2099-11-20");
    expect(await screen.findByText("Portátil 07 reservado hasta el 2099-11-20.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-ana", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Pedir Portátil 07" })).toBeNull();
    });
  });

  it.each([
    [400, "Falta la fecha de devolución", ""],
    [400, "La fecha de devolución no es válida", "2099-02-30"],
    [400, "La fecha de devolución ya ha pasado", "2020-11-20"],
    [409, "El equipo no está disponible", "2099-11-20"],
    [404, "No existe el equipo", "2099-11-20"],
  ])("con un %i enseña «%s» tal cual", async (status, mensaje, fecha) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(respuesta(LISTA)).mockResolvedValueOnce(respuesta({ error: mensaje }, status)),
    );
    render(<Equipos sesion={SESION} />);
    await pedir(fecha);
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });
});

describe("pantallas de prestamos", () => {
  it("la de equipos la ve cualquiera con sesión", () => {
    const equipos = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(equipos?.visible).toBeUndefined();
  });
});
