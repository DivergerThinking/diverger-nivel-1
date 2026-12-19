import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Vencidos } from "./Vencidos.js";
import { pantallas } from "./index.js";

const SOPORTE: Sesion = { token: "token-de-soporte", persona: { email: "soporte@empresa.com", nombre: "Soporte" } };
const ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** Responde a GET /api/prestamos/vencidos con el cuerpo y el código dados. */
function api(cuerpo: unknown, status = 200) {
  return vi.fn((ruta: string) =>
    Promise.resolve(ruta === "/api/prestamos/vencidos" ? respuesta(cuerpo, status) : respuesta({ error: "No existe" }, 404)),
  );
}

const VENCIDOS = [
  { id: "eq-1", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" },
  { id: "eq-2", nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2020-12-10" },
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Préstamos vencidos (HU-CON-01)", () => {
  it("el técnico ve «Monitor 03» y después «Portátil 07», cada uno con su persona y fecha, pedidos con el token de su sesión", async () => {
    const fetch = api(VENCIDOS);
    vi.stubGlobal("fetch", fetch);
    render(<Vencidos sesion={SOPORTE} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    const monitor = await within(tabla).findByText("Monitor 03");
    const portatil = within(tabla).getByText("Portátil 07");
    expect(monitor.compareDocumentPosition(portatil) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(tabla).getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2020-12-01")).toBeTruthy();
    expect(within(tabla).getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2020-12-10")).toBeTruthy();
    expect(within(tabla).queryByText("Proyector 01")).toBeNull();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-soporte" } });
  });

  it("sin préstamos vencidos lo dice, con la marca de su operación", async () => {
    vi.stubGlobal("fetch", api([]));
    render(<Vencidos sesion={SOPORTE} />);
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("a quien no es de IT le enseña tal cual el 403 de la API «Solo IT puede hacer esto.» y ningún vencido", async () => {
    vi.stubGlobal("fetch", api({ error: "Solo IT puede hacer esto." }, 403));
    render(<Vencidos sesion={ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("grid", { name: "Préstamos vencidos" })).toBeNull();
  });
});

describe("visibilidad de prestamos-vencidos", () => {
  const vencidos = pantallas.find((p) => p.id === "prestamos-vencidos");

  it("la ve IT: GET /api/prestamos/vencidos le responde 200", async () => {
    const fetch = api([]);
    vi.stubGlobal("fetch", fetch);
    expect(vencidos?.titulo).toBe("Préstamos vencidos");
    expect(await vencidos?.visible?.(SOPORTE)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-soporte" } });
  });

  it("no la ve quien no es de IT: GET /api/prestamos/vencidos le responde 403", async () => {
    vi.stubGlobal("fetch", api({ error: "Solo IT puede hacer esto." }, 403));
    expect(await vencidos?.visible?.(ANA)).toBe(false);
  });
});
