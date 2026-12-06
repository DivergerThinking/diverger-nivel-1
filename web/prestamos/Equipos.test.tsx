import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana Pérez" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos (HU-ACC-01, HU-INV-02)", () => {
  it("pide la lista con el token de la sesión y enseña cada equipo con su estado, persona y devolución", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "eq-1", nombre: "Portátil 07", estado: "disponible" },
          { id: "eq-2", nombre: "Monitor 03", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("disponible")).toBeTruthy();
    expect(screen.getByText("Monitor 03")).toBeTruthy();
    expect(screen.getByText("prestado")).toBeTruthy();
    expect(screen.getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-11-20")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("sin equipos lo dice", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("Todavía no hay equipos.")).toBeTruthy();
  });

  it("si la sesión no vale enseña el mensaje de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });

  it("solo ofrece pedir los equipos disponibles", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        respuesta([
          { id: "eq-1", nombre: "Portátil 07", estado: "disponible" },
          { id: "eq-2", nombre: "Monitor 03", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    render(<Equipos sesion={SESION} />);
    await screen.findByText("Portátil 07");
    expect(screen.getAllByRole("button", { name: "Pedir" })).toHaveLength(1);
  });

  it("la ve cualquiera con sesión iniciada", () => {
    const pantalla = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(pantalla?.titulo).toBe("Equipos");
    expect(pantalla?.visible).toBeUndefined();
  });
});

describe("pantalla Equipos: pedir un equipo disponible (HU-PRE-01, HU-PRE-05)", () => {
  const PORTATIL = { id: "eq-1", nombre: "Portátil 07", estado: "disponible" };

  /** La lista con el Portátil 07 disponible y, para la solicitud, la respuesta que se da. */
  function api(solicitud: Response) {
    const fetch = vi.fn((ruta: string) => Promise.resolve(ruta === "/api/equipos" ? respuesta([PORTATIL]) : solicitud));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }

  async function pedir(devolucion: string) {
    fireEvent.click(await screen.findByRole("button", { name: "Pedir" }));
    fireEvent.change(screen.getByLabelText(/Fecha de devolución/), { target: { value: devolucion } });
    fireEvent.submit(screen.getByRole("form", { name: "Pedir «Portátil 07»" }));
  }

  it("pide el equipo con el token de la sesión y la fecha, y lo enseña reservado a su nombre", async () => {
    const fetch = api(respuesta({ ...PORTATIL, estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, 201));
    render(<Equipos sesion={SESION} />);
    await pedir("2099-11-20");
    expect((await screen.findByRole("status")).textContent).toContain("reservado a tu nombre hasta el 2099-11-20");
    expect(screen.getByText("reservado")).toBeTruthy();
    expect(screen.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Pedir" })).toBeNull();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-ana", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
  });

  it.each([
    [409, "El equipo no está disponible"],
    [404, "No existe el equipo"],
    [400, "Falta la fecha de devolución"],
    [400, "La fecha de devolución no es válida"],
    [400, "La fecha de devolución ya ha pasado"],
  ])("con un %i enseña «%s» tal cual", async (status, mensaje) => {
    api(respuesta({ error: mensaje }, status));
    render(<Equipos sesion={SESION} />);
    await pedir("2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });
});
