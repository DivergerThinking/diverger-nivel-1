import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Historial } from "./Historial.js";
import { pantallas } from "./index.js";

const SOPORTE: Sesion = { token: "token-de-soporte", persona: { email: "soporte@empresa.com", nombre: "Soporte" } };
const ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const EQUIPOS = [
  { id: "eq-7", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
  { id: "eq-3", nombre: "Monitor 03", estado: "disponible" },
];
const HISTORIAL = [
  { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
  { persona: "luis.gomez@empresa.com", devolucion: "2020-11-01", estado: "devuelto" },
];

/** Responde a cada ruta con su cuerpo y su código. */
function api(rutas: Record<string, { cuerpo: unknown; status?: number }>) {
  return vi.fn((ruta: string) => {
    const r = rutas[ruta];
    return Promise.resolve(r ? respuesta(r.cuerpo, r.status) : respuesta({ error: "No existe" }, 404));
  });
}

function apiConHistorial(historial: { cuerpo: unknown; status?: number }) {
  return api({
    "/api/equipos": { cuerpo: EQUIPOS },
    "/api/prestamos/vencidos": { cuerpo: [] },
    "/api/equipos/eq-7/historial": historial,
  });
}

async function consultar() {
  const formulario = await screen.findByRole("form", { name: "Consultar el historial" });
  fireEvent.submit(formulario);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Historial de un equipo (HU-CON-02)", () => {
  it("el técnico consulta «Portátil 07» con el token de su sesión y ve primero el de ana.perez@empresa.com reservado y después el de luis.gomez@empresa.com devuelto", async () => {
    const fetch = apiConHistorial({ cuerpo: HISTORIAL });
    vi.stubGlobal("fetch", fetch);
    render(<Historial sesion={SOPORTE} />);
    await consultar();
    const tabla = await screen.findByRole("grid", { name: "Historial de «Portátil 07»" });
    const ana = await within(tabla).findByText("ana.perez@empresa.com");
    const luis = within(tabla).getByText("luis.gomez@empresa.com");
    expect(ana.compareDocumentPosition(luis) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(tabla).getByText("reservado")).toBeTruthy();
    expect(within(tabla).getByText("2099-11-20")).toBeTruthy();
    expect(within(tabla).getByText("devuelto")).toBeTruthy();
    expect(within(tabla).getByText("2020-11-01")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.obtenerHistorial");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-7/historial", { method: "GET", headers: { authorization: "Bearer token-de-soporte" } });
  });

  it("enseña los equipos para elegir uno, con las marcas del contrato de pantallas", async () => {
    vi.stubGlobal("fetch", apiConHistorial({ cuerpo: [] }));
    render(<Historial sesion={SOPORTE} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Monitor 03")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    const formulario = await screen.findByRole("form", { name: "Consultar el historial" });
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    expect(selector?.value).toBe("eq-7");
    expect([...(selector?.options ?? [])].map((o) => o.value).filter(Boolean)).toEqual(["eq-7", "eq-3"]);
    const vencidos = await screen.findByText("No hay préstamos vencidos.");
    expect(vencidos.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("un equipo que nunca se ha prestado lo dice, con la marca de su operación", async () => {
    vi.stubGlobal("fetch", apiConHistorial({ cuerpo: [] }));
    render(<Historial sesion={SOPORTE} />);
    await consultar();
    const vacia = await screen.findByText("Este equipo no se ha prestado nunca.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.obtenerHistorial");
  });

  it("enseña tal cual el 404 de la API «No existe el equipo»", async () => {
    vi.stubGlobal("fetch", apiConHistorial({ cuerpo: { error: "No existe el equipo" }, status: 404 }));
    render(<Historial sesion={SOPORTE} />);
    await consultar();
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
    expect(screen.queryByRole("grid", { name: "Historial de «Portátil 07»" })).toBeNull();
  });

  it("a quien no es de IT le enseña tal cual el 403 de la API «Solo IT puede hacer esto.» y ningún historial", async () => {
    vi.stubGlobal("fetch", api({
      "/api/equipos": { cuerpo: EQUIPOS },
      "/api/prestamos/vencidos": { cuerpo: { error: "Solo IT puede hacer esto." }, status: 403 },
      "/api/equipos/eq-7/historial": { cuerpo: { error: "Solo IT puede hacer esto." }, status: 403 },
    }));
    render(<Historial sesion={ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    await consultar();
    await waitFor(() => {
      expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual(["Solo IT puede hacer esto.", "Solo IT puede hacer esto."]);
    });
    expect(screen.queryByRole("grid", { name: "Historial de «Portátil 07»" })).toBeNull();
  });
});

describe("visibilidad de prestamos-historial", () => {
  const historial = pantallas.find((p) => p.id === "prestamos-historial");

  it("la ve IT: GET /api/prestamos/vencidos le responde 200", async () => {
    const fetch = api({ "/api/prestamos/vencidos": { cuerpo: [] } });
    vi.stubGlobal("fetch", fetch);
    expect(historial?.titulo).toBe("Historial de un equipo");
    expect(await historial?.visible?.(SOPORTE)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-soporte" } });
  });

  it("no la ve quien no es de IT: GET /api/prestamos/vencidos le responde 403", async () => {
    vi.stubGlobal("fetch", api({ "/api/prestamos/vencidos": { cuerpo: { error: "Solo IT puede hacer esto." }, status: 403 } }));
    expect(await historial?.visible?.(ANA)).toBe(false);
  });
});
