import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Historial } from "./Historial.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it1@empresa.com", nombre: "IT" } };
const CABECERAS = { method: "GET", headers: { authorization: "Bearer token-de-it" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

function simular(cuerpo: unknown, status = 200) {
  const fetch = vi.fn(() => Promise.resolve(respuesta(cuerpo, status)));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

/** Simula la API por método y ruta: cada clave, como «GET /api/equipos», da las respuestas en orden. */
function simularApi(respuestas: Record<string, { cuerpo: unknown; status?: number }[]>) {
  const fetch = vi.fn((ruta: string, init?: RequestInit) => {
    const lista = respuestas[`${init?.method ?? "GET"} ${ruta}`] ?? [];
    const siguiente = lista.length > 1 ? lista.shift() : lista[0];
    return Promise.resolve(siguiente ? respuesta(siguiente.cuerpo, siguiente.status) : respuesta({ error: "No existe la ruta" }, 404));
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const PORTATIL = { id: "eq-7", nombre: "Portátil 07", estado: "reservado", persona: "empleado1@empresa.com", devolucion: "2099-12-20" };
const MONITOR = { id: "eq-3", nombre: "Monitor 03", estado: "disponible" };
const HISTORIAL_PORTATIL = [
  { persona: "empleado1@empresa.com", devolucion: "2099-12-20", estado: "reservado" },
  { persona: "empleado2@empresa.com", devolucion: "2020-12-05", estado: "devuelto" },
];

describe("pantalla Historial de un equipo (HU-SEG-02)", () => {
  it("enseña la lista de equipos y el historial del primero, del más reciente al más antiguo, pedidos con el token de la sesión", async () => {
    const fetch = simularApi({
      "GET /api/prestamos/vencidos": [{ cuerpo: [] }],
      "GET /api/equipos": [{ cuerpo: [PORTATIL, MONITOR] }],
      "GET /api/equipos/eq-7/historial": [{ cuerpo: HISTORIAL_PORTATIL }],
    });
    render(<Historial sesion={SESION} />);
    const equipos = await screen.findByRole("grid", { name: "Equipos" });
    expect(equipos.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect(within(equipos).getByText("Monitor 03")).toBeTruthy();
    const tabla = await screen.findByRole("grid", { name: "Historial del equipo" });
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.verHistorial");
    const enTabla = within(tabla);
    expect(enTabla.getByText("reservado")).toBeTruthy();
    expect(enTabla.getByText("devuelto")).toBeTruthy();
    expect(enTabla.getByText("2020-12-05")).toBeTruthy();
    const texto = tabla.textContent;
    expect(texto.indexOf("empleado1@empresa.com")).toBeGreaterThanOrEqual(0);
    expect(texto.indexOf("empleado1@empresa.com")).toBeLessThan(texto.indexOf("empleado2@empresa.com"));
    expect(fetch).toHaveBeenCalledWith("/api/equipos", CABECERAS);
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-7/historial", CABECERAS);
  });

  it("al elegir otro equipo consulta su historial con el token de la sesión", async () => {
    const fetch = simularApi({
      "GET /api/prestamos/vencidos": [{ cuerpo: [] }],
      "GET /api/equipos": [{ cuerpo: [PORTATIL, MONITOR] }],
      "GET /api/equipos/eq-7/historial": [{ cuerpo: HISTORIAL_PORTATIL }],
      "GET /api/equipos/eq-3/historial": [{ cuerpo: [{ persona: "empleado3@empresa.com", devolucion: "2020-11-20", estado: "devuelto" }] }],
    });
    render(<Historial sesion={SESION} />);
    await screen.findByRole("grid", { name: "Historial del equipo" });
    const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
    if (!selector) throw new Error("Falta el selector del equipo");
    expect(selector.value).toBe("eq-7");
    fireEvent.change(selector, { target: { value: "eq-3" } });
    fireEvent.submit(screen.getByRole("form", { name: "Consultar el historial" }));
    await waitFor(() => {
      expect(within(screen.getByRole("grid", { name: "Historial del equipo" })).getByText("empleado3@empresa.com")).toBeTruthy();
    });
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-3/historial", CABECERAS);
  });

  it("un equipo sin préstamos enseña el historial vacío con la marca de su operación", async () => {
    simularApi({
      "GET /api/prestamos/vencidos": [{ cuerpo: [] }],
      "GET /api/equipos": [{ cuerpo: [MONITOR] }],
      "GET /api/equipos/eq-3/historial": [{ cuerpo: [] }],
    });
    render(<Historial sesion={SESION} />);
    expect((await screen.findByText("Este equipo no ha tenido préstamos.")).getAttribute("data-operacion")).toBe("prestamos.verHistorial");
  });

  it("enseña tal cual el 404 «No existe el equipo»", async () => {
    simularApi({
      "GET /api/prestamos/vencidos": [{ cuerpo: [] }],
      "GET /api/equipos": [{ cuerpo: [PORTATIL] }],
      "GET /api/equipos/eq-7/historial": [{ cuerpo: { error: "No existe el equipo" }, status: 404 }],
    });
    render(<Historial sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
  });

  it("enseña tal cual el 403 «Solo IT puede hacer esto.»", async () => {
    simular({ error: "Solo IT puede hacer esto." }, 403);
    render(<Historial sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  it("enseña los préstamos vencidos con la marca de su operación, pedidos con el token de la sesión", async () => {
    const fetch = simularApi({
      "GET /api/prestamos/vencidos": [{ cuerpo: [{ id: "eq-7", nombre: "Portátil 07", persona: "empleado1@empresa.com", devolucion: "2020-11-01" }] }],
      "GET /api/equipos": [{ cuerpo: [] }],
    });
    render(<Historial sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(within(tabla).getByText("2020-11-01")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", CABECERAS);
  });
});

describe("visibilidad del historial de un equipo (HU-SEG-02)", () => {
  const historial = pantallas.find((p) => p.id === "prestamos-historial");

  it("es la pantalla Historial", () => {
    expect(historial?.Componente).toBe(Historial);
  });

  it("la ve una cuenta de IT, porque GET /api/prestamos/vencidos le responde bien", async () => {
    const fetch = simular([]);
    expect(await historial?.visible?.(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", CABECERAS);
  });

  it("no la ve quien recibe 403 «Solo IT puede hacer esto.»", async () => {
    simular({ error: "Solo IT puede hacer esto." }, 403);
    expect(await historial?.visible?.(SESION)).toBe(false);
  });
});
