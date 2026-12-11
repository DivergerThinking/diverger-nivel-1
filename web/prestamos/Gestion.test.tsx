import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Gestion } from "./Gestion.js";
import { pantallas } from "./index.js";

const SESION_IT: Sesion = { token: "token-de-it", persona: { email: "IT@Empresa.com", nombre: "IT" } };
const SESION_ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Gestión de préstamos", () => {
  const gestion = pantallas.find((p) => p.id === "prestamos-gestion");

  it("la ve IT: GET /api/prestamos/vencidos responde 200 con el token de la sesión", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(await gestion?.visible?.(SESION_IT)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("un empleado no la ve: GET /api/prestamos/vencidos responde 403 «Solo IT puede hacer esto.»", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await gestion?.visible?.(SESION_ANA)).toBe(false);
  });

  it("enseña los equipos con estado, persona y devolución, pedidos con el token de la sesión", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "e1", nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
          { id: "e2", nombre: "Portátil 07", estado: "disponible" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Gestion sesion={SESION_IT} />);
    // La tabla del kit rellena sus filas después de montarse: se espera a la primera antes de leerla.
    await screen.findByText("Monitor 03");
    const tabla = screen.getByRole("grid", { name: "Gestión de préstamos" });
    expect(tabla.textContent).toContain("prestado");
    expect(tabla.textContent).toContain("ana.perez@empresa.com");
    expect(tabla.textContent).toContain("2099-11-20");
    expect(tabla.textContent).toContain("Portátil 07");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("un error de la API se enseña tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Gestion sesion={SESION_ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  describe("HU-IT-02: entregar un equipo reservado", () => {
    const PORTATIL = { id: "e1", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
    const MONITOR = { id: "e2", nombre: "Monitor 03", estado: "disponible" };

    /** La API: GET /api/equipos da la lista y POST /api/equipos/{id}/entrega da la respuesta indicada. */
    function apiConEntrega(entrega: () => Response, lista: unknown[] = [PORTATIL, MONITOR]) {
      return vi.fn((_ruta: string, opciones: RequestInit) => Promise.resolve(opciones.method === "POST" ? entrega() : respuesta(lista)));
    }

    async function entregar() {
      const formulario = await screen.findByRole("form", { name: "Entregar un equipo reservado" });
      fireEvent.submit(formulario);
    }

    it("criterio 1: entrega «Portátil 07» con el token de la sesión y lo enseña prestado a ana.perez@empresa.com con devolución 2099-11-20", async () => {
      const fetch = apiConEntrega(() => respuesta({ ...PORTATIL, estado: "prestado" }));
      vi.stubGlobal("fetch", fetch);
      render(<Gestion sesion={SESION_IT} />);
      await entregar();
      const hecho = await screen.findByRole("status");
      expect(hecho.textContent).toContain("Portátil 07");
      expect(hecho.textContent).toContain("ana.perez@empresa.com");
      expect(hecho.textContent).toContain("2099-11-20");
      expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/entrega", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
      const fila = within(screen.getByRole("grid", { name: "Gestión de préstamos" }))
        .getAllByRole("row")
        .find((f) => f.textContent.includes("Portátil 07"));
      expect(fila?.textContent).toContain("prestado");
      expect(fila?.textContent).toContain("ana.perez@empresa.com");
      expect(fila?.textContent).toContain("2099-11-20");
    });

    it("solo se puede elegir un equipo reservado", async () => {
      vi.stubGlobal("fetch", apiConEntrega(() => respuesta({})));
      render(<Gestion sesion={SESION_IT} />);
      const formulario = await screen.findByRole("form", { name: "Entregar un equipo reservado" });
      const selector = within(formulario).getByRole("button", { name: /Equipo reservado/ });
      expect(selector.textContent).toContain("Portátil 07");
      expect(selector.textContent).not.toContain("Monitor 03");
    });

    it("sin equipos reservados no deja entregar ninguno", async () => {
      vi.stubGlobal("fetch", apiConEntrega(() => respuesta({}), [MONITOR]));
      render(<Gestion sesion={SESION_IT} />);
      expect(await screen.findByText("No hay equipos reservados para entregar.")).toBeTruthy();
      expect(screen.queryByRole("form", { name: "Entregar un equipo reservado" })).toBeNull();
    });

    it.each([
      ["criterio 2", 409, "El equipo no está reservado"],
      ["equipo que no existe", 404, "No existe el equipo"],
      ["cuenta que no es de IT", 403, "Solo IT puede hacer esto."],
    ])("%s: enseña el mensaje de la API tal cual (%i «%s»)", async (_criterio, status, mensaje) => {
      vi.stubGlobal("fetch", apiConEntrega(() => respuesta({ error: mensaje }, status)));
      render(<Gestion sesion={SESION_IT} />);
      await entregar();
      expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
      expect(screen.queryByRole("status")).toBeNull();
    });
  });
});
