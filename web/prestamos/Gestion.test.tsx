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

  describe("HU-IT-03: prestar un equipo en el mostrador", () => {
    const MONITOR = { id: "e2", nombre: "Monitor 03", estado: "disponible" };
    const PORTATIL = { id: "e1", nombre: "Portátil 07", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" };
    const ANA = "ana.perez@empresa.com";

    /** La API: GET /api/equipos da la lista y POST /api/equipos/{id}/prestamo da la respuesta indicada. */
    function apiConPrestamo(prestamo: () => Response, lista: unknown[] = [PORTATIL, MONITOR]) {
      return vi.fn((_ruta: string, opciones: RequestInit) => Promise.resolve(opciones.method === "POST" ? prestamo() : respuesta(lista)));
    }

    async function prestar(persona: string, devolucion: string) {
      const formulario = await screen.findByRole("form", { name: "Prestar un equipo en el mostrador" });
      fireEvent.change(within(formulario).getByLabelText(/Persona/), { target: { value: persona } });
      fireEvent.change(within(formulario).getByLabelText(/Fecha de devolución/), { target: { value: devolucion } });
      fireEvent.submit(formulario);
    }

    it.each([["criterio 1", "2099-11-20"], ["criterio 2, devolución pasada", "2020-12-01"]])(
      "%s: presta «Monitor 03» a ana.perez@empresa.com con devolución %s, con el token de la sesión, y lo enseña prestado",
      async (_criterio, devolucion) => {
        const fetch = apiConPrestamo(() => respuesta({ ...MONITOR, estado: "prestado", persona: ANA, devolucion }, 201));
        vi.stubGlobal("fetch", fetch);
        render(<Gestion sesion={SESION_IT} />);
        await prestar(ANA, devolucion);
        const hecho = await screen.findByRole("status");
        expect(hecho.textContent).toBe(`Equipo «Monitor 03» prestado a ${ANA} con devolución ${devolucion}.`);
        expect(fetch).toHaveBeenCalledWith("/api/equipos/e2/prestamo", {
          method: "POST",
          headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
          body: JSON.stringify({ persona: ANA, devolucion }),
        });
        const fila = within(screen.getByRole("grid", { name: "Gestión de préstamos" }))
          .getAllByRole("row")
          .find((f) => f.textContent.includes("Monitor 03"));
        expect(fila?.textContent).toContain("prestado");
        expect(fila?.textContent).toContain(ANA);
        expect(fila?.textContent).toContain(devolucion);
      },
    );

    it("solo se puede elegir un equipo disponible", async () => {
      vi.stubGlobal("fetch", apiConPrestamo(() => respuesta({})));
      render(<Gestion sesion={SESION_IT} />);
      const formulario = await screen.findByRole("form", { name: "Prestar un equipo en el mostrador" });
      const selector = within(formulario).getByRole("button", { name: /Equipo disponible/ });
      expect(selector.textContent).toContain("Monitor 03");
      expect(selector.textContent).not.toContain("Portátil 07");
    });

    it("sin equipos disponibles no deja prestar ninguno", async () => {
      vi.stubGlobal("fetch", apiConPrestamo(() => respuesta({}), [PORTATIL]));
      render(<Gestion sesion={SESION_IT} />);
      expect(await screen.findByText("No hay equipos disponibles para prestar.")).toBeTruthy();
      expect(screen.queryByRole("form", { name: "Prestar un equipo en el mostrador" })).toBeNull();
    });

    it.each([
      ["criterio 3", 400, "La fecha de devolución no es válida"],
      ["criterio 4 y 5", 409, "El equipo no está disponible"],
      ["criterio 6", 400, "Faltan la persona o la fecha de devolución"],
      ["equipo que no existe", 404, "No existe el equipo"],
      ["cuenta que no es de IT", 403, "Solo IT puede hacer esto."],
    ])("%s: enseña el mensaje de la API tal cual (%i «%s»)", async (_criterio, status, mensaje) => {
      vi.stubGlobal("fetch", apiConPrestamo(() => respuesta({ error: mensaje }, status)));
      render(<Gestion sesion={SESION_IT} />);
      await prestar(ANA, "2099-11-20");
      expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
      expect(screen.queryByRole("status")).toBeNull();
    });
  });

  describe("HU-IT-04: apuntar la devolución de un equipo", () => {
    const MONITOR = { id: "e2", nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
    const PORTATIL = { id: "e1", nombre: "Portátil 07", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" };

    /** La API: GET /api/equipos da la lista y POST /api/equipos/{id}/devolucion da la respuesta indicada. */
    function apiConDevolucion(devolucion: () => Response, lista: unknown[] = [PORTATIL, MONITOR]) {
      return vi.fn((_ruta: string, opciones: RequestInit) => Promise.resolve(opciones.method === "POST" ? devolucion() : respuesta(lista)));
    }

    async function devolver() {
      const formulario = await screen.findByRole("form", { name: "Apuntar la devolución de un equipo" });
      fireEvent.submit(formulario);
    }

    it("criterio 1: apunta la devolución de «Monitor 03» con el token de la sesión y lo enseña disponible sin persona ni fecha de devolución", async () => {
      const fetch = apiConDevolucion(() => respuesta({ id: "e2", nombre: "Monitor 03", estado: "disponible" }));
      vi.stubGlobal("fetch", fetch);
      render(<Gestion sesion={SESION_IT} />);
      await devolver();
      const hecho = await screen.findByRole("status");
      expect(hecho.textContent).toBe("Equipo «Monitor 03» devuelto: vuelve a estar disponible.");
      expect(fetch).toHaveBeenCalledWith("/api/equipos/e2/devolucion", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
      const fila = within(screen.getByRole("grid", { name: "Gestión de préstamos" }))
        .getAllByRole("row")
        .find((f) => f.textContent.includes("Monitor 03"));
      expect(fila?.textContent).toContain("disponible");
      expect(fila?.textContent).not.toContain("ana.perez@empresa.com");
      expect(fila?.textContent).not.toContain("2099-11-20");
    });

    it("solo se puede elegir un equipo prestado", async () => {
      vi.stubGlobal("fetch", apiConDevolucion(() => respuesta({})));
      render(<Gestion sesion={SESION_IT} />);
      const formulario = await screen.findByRole("form", { name: "Apuntar la devolución de un equipo" });
      const selector = within(formulario).getByRole("button", { name: /Equipo prestado/ });
      expect(selector.textContent).toContain("Monitor 03");
      expect(selector.textContent).not.toContain("Portátil 07");
    });

    it("sin equipos prestados no deja apuntar ninguna devolución", async () => {
      vi.stubGlobal("fetch", apiConDevolucion(() => respuesta({}), [PORTATIL]));
      render(<Gestion sesion={SESION_IT} />);
      expect(await screen.findByText("No hay equipos prestados para devolver.")).toBeTruthy();
      expect(screen.queryByRole("form", { name: "Apuntar la devolución de un equipo" })).toBeNull();
    });

    it.each([
      ["criterio 2", 409, "El equipo no está prestado"],
      ["equipo que no existe", 404, "No existe el equipo"],
      ["cuenta que no es de IT", 403, "Solo IT puede hacer esto."],
    ])("%s: enseña el mensaje de la API tal cual (%i «%s»)", async (_criterio, status, mensaje) => {
      vi.stubGlobal("fetch", apiConDevolucion(() => respuesta({ error: mensaje }, status)));
      render(<Gestion sesion={SESION_IT} />);
      await devolver();
      expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
      expect(screen.queryByRole("status")).toBeNull();
    });
  });
});
