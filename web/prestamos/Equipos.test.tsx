import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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

describe("pantalla Equipos (HU-ACC-01)", () => {
  it("con la sesión de ana.perez@empresa.com pide los equipos con su token y los enseña con su estado", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
          { id: "pr-02", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("disponible")).toBeTruthy();
    expect(screen.getByText("Proyector 02")).toBeTruthy();
    expect(screen.getByText("prestado")).toBeTruthy();
    expect(screen.getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(screen.getByText("2099-11-20")).toBeTruthy();
    expect(screen.getByText("Has entrado como ana.perez@empresa.com.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("sin equipos dados de alta enseña que no hay ninguno", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("No hay equipos dados de alta.")).toBeTruthy();
  });

  it("enseña tal cual «Inicia sesión con Google.» cuando la API responde 401", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pantalla Equipos: ver los equipos y su estado (HU-ACC-02)", () => {
  function fila(nombre: string): HTMLElement {
    const encontrada = screen.getAllByRole("row").find((f) => f.textContent.includes(nombre));
    if (!encontrada) throw new Error(`No hay fila para ${nombre}`);
    return encontrada;
  }

  it("enseña el «Portátil 07» disponible sin persona ni devolución y el «Proyector 02» prestado a luis.gomez@empresa.com hasta el 2099-11-20", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        respuesta([
          { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
          { id: "pr-02", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    render(<Equipos sesion={SESION} />);
    await screen.findByText("Portátil 07");
    const portatil = fila("Portátil 07");
    expect(within(portatil).getByText("disponible")).toBeTruthy();
    expect(portatil.textContent).not.toContain("@");
    expect(portatil.textContent).not.toContain("2099-11-20");
    const proyector = fila("Proyector 02");
    expect(within(proyector).getByText("prestado")).toBeTruthy();
    expect(within(proyector).getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(within(proyector).getByText("2099-11-20")).toBeTruthy();
  });

  it("enseña la persona y la fecha de devolución de un equipo reservado", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(respuesta([{ id: "pc-07", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }])),
    );
    render(<Equipos sesion={SESION} />);
    await screen.findByText("Portátil 07");
    const portatil = fila("Portátil 07");
    expect(within(portatil).getByText("reservado")).toBeTruthy();
    expect(within(portatil).getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(within(portatil).getByText("2099-11-20")).toBeTruthy();
  });

  it("con la lista vacía de la API no enseña ninguna fila de equipo", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("No hay equipos dados de alta.")).toBeTruthy();
    expect(screen.queryAllByRole("row")).toHaveLength(0);
  });
});

describe("pantalla Equipos: pedir un equipo libre (HU-SOL-01)", () => {
  const PORTATIL = { id: "pc-07", nombre: "Portátil 07", estado: "disponible" };

  function fila(nombre: string): HTMLElement {
    const encontrada = screen.getAllByRole("row").find((f) => f.textContent.includes(nombre));
    if (!encontrada) throw new Error(`No hay fila para ${nombre}`);
    return encontrada;
  }

  /** La lista de equipos con el «Portátil 07» disponible y, después, la respuesta de la solicitud. */
  function api(solicitud: Response) {
    const fetch = vi.fn((ruta: string) => Promise.resolve(ruta === "/api/equipos" ? respuesta([PORTATIL]) : solicitud));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }

  async function pedir(devolucion: string) {
    await screen.findByText("Portátil 07");
    fireEvent.click(within(fila("Portátil 07")).getByRole("button", { name: "Pedir" }));
    fireEvent.change(screen.getByLabelText(/Fecha de devolución/), { target: { value: devolucion } });
    fireEvent.submit(screen.getByRole("form", { name: "Pedir «Portátil 07»" }));
  }

  it("pide el «Portátil 07» con el token de la sesión y la fecha, y lo enseña reservado a ana.perez@empresa.com hasta el 2099-11-20", async () => {
    const fetch = api(respuesta({ ...PORTATIL, estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, 201));
    render(<Equipos sesion={SESION} />);
    await pedir("2099-11-20");
    expect(await screen.findByText("«Portátil 07» reservado a tu nombre hasta el 2099-11-20.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-ana", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
    const portatil = fila("Portátil 07");
    expect(within(portatil).getByText("reservado")).toBeTruthy();
    expect(within(portatil).getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(within(portatil).queryByRole("button", { name: "Pedir" })).toBeNull();
  });

  it("solo ofrece pedir los equipos disponibles", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        respuesta([PORTATIL, { id: "pr-02", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }]),
      ),
    );
    render(<Equipos sesion={SESION} />);
    await screen.findByText("Portátil 07");
    expect(within(fila("Portátil 07")).getByRole("button", { name: "Pedir" })).toBeTruthy();
    expect(within(fila("Proyector 02")).queryByRole("button", { name: "Pedir" })).toBeNull();
  });

  it.each([
    [409, "El equipo no está disponible", "2099-11-20"],
    [400, "La fecha de devolución no es válida", "2026-02-30"],
    [400, "La fecha de devolución ya ha pasado", "2020-11-20"],
    [400, "Falta la fecha de devolución", ""],
    [404, "No existe el equipo", "2099-11-20"],
  ])("enseña tal cual el %i «%s» de la API", async (status, mensaje, devolucion) => {
    api(respuesta({ error: mensaje }, status));
    render(<Equipos sesion={SESION} />);
    await pedir(devolucion);
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });
});

describe("pantallas del contexto prestamos", () => {
  it("la de equipos la ve cualquiera con sesión iniciada", () => {
    const equipos = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(equipos?.titulo).toBe("Equipos");
    expect(equipos?.visible).toBeUndefined();
  });
});
