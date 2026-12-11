import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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

  describe("HU-SOL-02: pedir un equipo libre", () => {
    const PORTATIL = { id: "e1", nombre: "Portátil 07", estado: "disponible" };
    const PROYECTOR = { id: "e2", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" };

    /** La API: GET /api/equipos da la lista y POST /api/equipos/{id}/solicitud da la respuesta indicada. */
    function apiConSolicitud(solicitud: () => Response) {
      return vi.fn((_ruta: string, opciones: RequestInit) =>
        Promise.resolve(opciones.method === "POST" ? solicitud() : respuesta([PORTATIL, PROYECTOR])),
      );
    }

    async function pedir(devolucion: string) {
      const formulario = await screen.findByRole("form", { name: "Pedir un equipo" });
      fireEvent.change(within(formulario).getByLabelText(/Fecha de devolución/), { target: { value: devolucion } });
      fireEvent.submit(formulario);
    }

    it("criterio 1: pide «Portátil 07» con devolución 2099-11-20 con el token de la sesión y lo enseña reservado a su nombre", async () => {
      const fetch = apiConSolicitud(() =>
        respuesta({ id: "e1", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, 201),
      );
      vi.stubGlobal("fetch", fetch);
      render(<Equipos sesion={SESION} />);
      await pedir("2099-11-20");
      const hecho = await screen.findByRole("status");
      expect(hecho.textContent).toContain("Portátil 07");
      expect(hecho.textContent).toContain("2099-11-20");
      expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/solicitud", {
        method: "POST",
        headers: { authorization: "Bearer token-de-ana", "content-type": "application/json" },
        body: JSON.stringify({ devolucion: "2099-11-20" }),
      });
      const fila = within(screen.getByRole("grid", { name: "Equipos" }))
        .getAllByRole("row")
        .find((f) => f.textContent.includes("Portátil 07"));
      expect(fila?.textContent).toContain("reservado");
      expect(fila?.textContent).toContain("ana.perez@empresa.com");
      expect(fila?.textContent).toContain("2099-11-20");
    });

    it("solo se puede elegir un equipo disponible", async () => {
      vi.stubGlobal("fetch", apiConSolicitud(() => respuesta({}, 201)));
      render(<Equipos sesion={SESION} />);
      const formulario = await screen.findByRole("form", { name: "Pedir un equipo" });
      const selector = within(formulario).getByRole("button", { name: /Equipo/ });
      expect(selector.textContent).toContain("Portátil 07");
      expect(selector.textContent).not.toContain("Proyector 02");
    });

    it("sin equipos disponibles no deja pedir ninguno", async () => {
      vi.stubGlobal("fetch", () => Promise.resolve(respuesta([PROYECTOR])));
      render(<Equipos sesion={SESION} />);
      expect(await screen.findByText("No hay equipos disponibles para pedir.")).toBeTruthy();
      expect(screen.queryByRole("form", { name: "Pedir un equipo" })).toBeNull();
    });

    it.each([
      ["criterio 2", "2099-11-20", 409, "El equipo no está disponible"],
      ["criterio 3", "", 400, "Falta la fecha de devolución"],
      ["criterio 4", "2026-02-30", 400, "La fecha de devolución no es válida"],
      ["criterio 5", "2020-11-20", 400, "La fecha de devolución ya ha pasado"],
      ["criterio 6", "2099-11-20", 409, "El equipo no está disponible"],
      ["equipo que no existe", "2099-11-20", 404, "No existe el equipo"],
    ])("%s: enseña el mensaje de la API tal cual (%s → %i «%s»)", async (_criterio, devolucion, status, mensaje) => {
      vi.stubGlobal("fetch", apiConSolicitud(() => respuesta({ error: mensaje }, status)));
      render(<Equipos sesion={SESION} />);
      await pedir(devolucion);
      expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
      expect(screen.queryByRole("status")).toBeNull();
    });
  });

  it("la pantalla la ve cualquiera con la sesión iniciada", () => {
    const [equipos] = pantallas;
    expect(equipos?.id).toBe("prestamos-equipos");
    expect(equipos?.visible).toBeUndefined();
  });
});
