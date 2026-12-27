import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Vencidos } from "./Vencidos.js";
import { pantallas } from "./index.js";

const IT: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };
const LUIS: Sesion = { token: "token-de-luis", persona: { email: "luis.gomez@empresa.com", nombre: "Luis Gómez" } };

// Como los responde la API: del más antiguo al más reciente.
const VENCIDOS = [
  { id: "eq-7", nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2020-11-10" },
  { id: "eq-3", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos", () => {
  it("al abrirla lee los vencidos con el token de la sesión y los enseña en orden, con el equipo, la persona y la devolución (HU-CON-01, criterio 1)", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta(VENCIDOS)));
    vi.stubGlobal("fetch", fetch);
    render(<Vencidos sesion={IT} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    const portatil = (await within(tabla).findByText("Portátil 07")).closest('[role="row"]');
    const monitor = within(tabla).getByText("Monitor 03").closest('[role="row"]');
    expect(portatil?.textContent).toContain("luis.gomez@empresa.com");
    expect(portatil?.textContent).toContain("2020-11-10");
    expect(monitor?.textContent).toContain("ana.perez@empresa.com");
    expect(monitor?.textContent).toContain("2020-11-20");
    const filas = within(tabla).getAllByRole("row");
    expect(filas.indexOf(portatil as HTMLElement)).toBeLessThan(filas.indexOf(monitor as HTMLElement));
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("enseña, en el orden de la API, los días de retraso de cada préstamo hasta hoy en Madrid (HU-CON-01, criterio 4)", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        respuesta([
          { id: "eq-7", nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2026-12-10" },
          { id: "eq-3", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2026-12-20" },
          { id: "eq-2", nombre: "Proyector 02", persona: "eva.ruiz@empresa.com", devolucion: "2026-12-25" },
        ]),
      ),
    );
    render(<Vencidos sesion={IT} ahora={() => new Date("2026-12-26T10:00:00Z")} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    await within(tabla).findByText("Portátil 07");
    expect(within(tabla).getByRole("columnheader", { name: "Días de retraso" })).toBeDefined();
    const filas = within(tabla)
      .getAllByRole("row")
      .filter((fila) => within(fila).queryAllByRole("gridcell").length > 0)
      .map((fila) => [fila.querySelector('[role="rowheader"]')?.textContent, ...within(fila).getAllByRole("gridcell").map((c) => c.textContent)]);
    expect(filas).toEqual([
      ["Portátil 07", "luis.gomez@empresa.com", "2026-12-10", "16"],
      ["Monitor 03", "ana.perez@empresa.com", "2026-12-20", "6"],
      ["Proyector 02", "eva.ruiz@empresa.com", "2026-12-25", "1"],
    ]);
  });

  it("cuenta con el día de Madrid aunque el reloj vaya en UTC: a las 23:30 UTC del 26 ya es 27 (HU-CON-01, criterio 5)", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(respuesta([{ id: "eq-3", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2026-12-20" }])),
    );
    render(<Vencidos sesion={IT} ahora={() => new Date("2026-12-26T23:30:00Z")} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    const fila = (await within(tabla).findByText("Monitor 03")).closest('[role="row"]') as HTMLElement;
    expect(within(fila).getAllByRole("gridcell").at(-1)?.textContent).toBe("7");
  });

  it("el cambio de hora no altera la cuenta de días (HU-CON-01, criterio 6)", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(respuesta([{ id: "eq-3", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2026-10-24" }])),
    );
    render(<Vencidos sesion={IT} ahora={() => new Date("2026-10-26T08:00:00Z")} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    const fila = (await within(tabla).findByText("Monitor 03")).closest('[role="row"]') as HTMLElement;
    expect(within(fila).getAllByRole("gridcell").at(-1)?.textContent).toBe("2");
  });

  it("sin préstamos vencidos lo dice, con la marca de la operación", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Vencidos sesion={IT} />);
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("si la API falla enseña su mensaje tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Vencidos sesion={LUIS} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("la ve IT, porque GET /api/prestamos/vencidos le responde 200", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    const pantalla = pantallas.find((p) => p.id === "prestamos-vencidos");
    expect(pantalla?.visible).toBeDefined();
    expect(await pantalla?.visible?.(IT)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("no la ve un empleado que no es de IT, porque GET /api/prestamos/vencidos le responde 403", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    const pantalla = pantallas.find((p) => p.id === "prestamos-vencidos");
    expect(await pantalla?.visible?.(LUIS)).toBe(false);
  });
});
