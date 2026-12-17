import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Historial } from "./Historial.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-marta", persona: { email: "marta.ruiz@empresa.com", nombre: "Marta" } };
const PORTATIL = "6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
const MONITOR = "0b6f2c1e-3d4a-4b5c-9d8e-7f6a5b4c3d2e";
const LUIS = "luis.gomez@empresa.com";
const ANA = "ana.perez@empresa.com";

const EQUIPOS = [
  { id: MONITOR, nombre: "Monitor 12", estado: "disponible" },
  { id: PORTATIL, nombre: "Portátil 07", estado: "reservado", persona: LUIS, devolucion: "2099-12-01" },
];
const VENCIDO = { id: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d", nombre: "Proyector 03", persona: ANA, devolucion: "2020-01-10" };
const HISTORIAL_DEL_PORTATIL = [
  { persona: LUIS, devolucion: "2099-12-01", estado: "reservado" },
  { persona: ANA, devolucion: "2099-11-20", estado: "devuelto" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** Simula la API: la lista de equipos, los vencidos y el historial que diga `historial` para cada ruta. */
function servidor(historial: (ruta: string) => Response, vencidos: () => Response = () => respuesta([VENCIDO])) {
  const fetch = vi.fn((ruta: string) => {
    if (ruta === "/api/equipos") return Promise.resolve(respuesta(EQUIPOS));
    if (ruta === "/api/prestamos/vencidos") return Promise.resolve(vencidos());
    return Promise.resolve(historial(ruta));
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function selectorDelEquipo(): HTMLSelectElement {
  const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
  if (!selector) throw new Error("No está el selector del equipo");
  return selector;
}

/** Espera a que lleguen los equipos y elige uno en el selector. */
async function elegir(id: string) {
  const tabla = await screen.findByRole("grid", { name: "Equipos" });
  await within(tabla).findByText("Portátil 07");
  fireEvent.change(selectorDelEquipo(), { target: { value: id } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Historial de un equipo (HU-SEG-02)", () => {
  it("al elegir «Portátil 07» pide su historial con el token de la sesión y enseña primero la reserva de Luis y después el préstamo devuelto de Ana", async () => {
    const fetch = servidor(() => respuesta(HISTORIAL_DEL_PORTATIL));
    render(<Historial sesion={SESION} />);
    await elegir(PORTATIL);
    const tabla = await screen.findByRole("grid", { name: "Historial de Portátil 07" });
    const deLuis = (await within(tabla).findByText(LUIS)).closest("[role=row]");
    const deAna = (await within(tabla).findByText(ANA)).closest("[role=row]");
    expect(deLuis?.textContent).toContain("2099-12-01");
    expect(deLuis?.textContent).toContain("reservado");
    expect(deAna?.textContent).toContain("2099-11-20");
    expect(deAna?.textContent).toContain("devuelto");
    const filas = within(tabla).getAllByRole("row").map((fila) => fila.textContent);
    expect(filas.findIndex((t) => t.includes(LUIS))).toBeLessThan(filas.findIndex((t) => t.includes(ANA)));
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.obtenerHistorial");
    expect(fetch).toHaveBeenCalledWith(`/api/equipos/${PORTATIL}/historial`, { method: "GET", headers: { authorization: "Bearer token-de-marta" } });
  });

  it("«Monitor 12», entregado tras su solicitud, enseña un solo préstamo prestado", async () => {
    servidor(() => respuesta([{ persona: LUIS, devolucion: "2099-11-20", estado: "prestado" }]));
    render(<Historial sesion={SESION} />);
    await elegir(MONITOR);
    const tabla = await screen.findByRole("grid", { name: "Historial de Monitor 12" });
    const fila = (await within(tabla).findByText(LUIS)).closest("[role=row]");
    expect(fila?.textContent).toContain("2099-11-20");
    expect(fila?.textContent).toContain("prestado");
    expect(within(tabla).getAllByRole("row")).toHaveLength(2);
  });

  it("un equipo sin préstamos lo dice, con la marca de la operación", async () => {
    servidor(() => respuesta([]));
    render(<Historial sesion={SESION} />);
    await elegir(MONITOR);
    expect((await screen.findByText("Este equipo no tiene préstamos.")).getAttribute("data-operacion")).toBe("prestamos.obtenerHistorial");
  });

  it("si el equipo no existe, enseña «No existe el equipo» tal cual y ningún préstamo", async () => {
    servidor(() => respuesta({ error: "No existe el equipo" }, 404));
    render(<Historial sesion={SESION} />);
    await elegir(PORTATIL);
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
    expect(screen.queryByRole("grid", { name: "Historial de Portátil 07" })).toBeNull();
  });

  it("a quien no es de IT le enseña «Solo IT puede hacer esto.» tal cual y ningún préstamo", async () => {
    // A quien no es de IT, la API le responde 403 también en los vencidos, así que no ve ningún préstamo en la pantalla.
    const soloIT = () => respuesta({ error: "Solo IT puede hacer esto." }, 403);
    const fetch = servidor(soloIT, soloIT);
    render(<Historial sesion={SESION} />);
    await elegir(PORTATIL);
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(`/api/equipos/${PORTATIL}/historial`, { method: "GET", headers: { authorization: "Bearer token-de-marta" } });
    });
    await waitFor(() => {
      expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual(["Solo IT puede hacer esto.", "Solo IT puede hacer esto."]);
    });
    expect(screen.queryByRole("grid", { name: "Historial de Portátil 07" })).toBeNull();
    expect(screen.queryByText(ANA)).toBeNull();
  });

  it("al enviar el formulario sin equipo elegido lo dice y no llama a la API del historial", async () => {
    const fetch = servidor(() => respuesta(HISTORIAL_DEL_PORTATIL));
    render(<Historial sesion={SESION} />);
    await screen.findByRole("grid", { name: "Equipos" });
    fireEvent.submit(screen.getByRole("form", { name: "Consultar el historial" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Elige el equipo cuyo historial quieres ver.");
    expect(fetch.mock.calls.some(([ruta]) => ruta.endsWith("/historial"))).toBe(false);
  });

  it("enseña los equipos de prestamos.listarEquipos y los vencidos de prestamos.listarVencidos, con sus marcas", async () => {
    servidor(() => respuesta([]));
    render(<Historial sesion={SESION} />);
    const equipos = await screen.findByRole("grid", { name: "Equipos" });
    expect((await within(equipos).findByText("Monitor 12")).closest("[role=row]")?.textContent).toContain("disponible");
    expect(equipos.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    const vencidos = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect((await within(vencidos).findByText("Proyector 03")).closest("[role=row]")?.textContent).toContain("2020-01-10");
    expect(vencidos.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });
});

describe("pantalla Historial de un equipo en el menú", () => {
  const visible = pantallas.find((p) => p.id === "prestamos-historial")?.visible;

  it("está en las pantallas del contexto y solo la ve quien puede ver los préstamos vencidos", async () => {
    expect(visible).toBeDefined();
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(await visible?.(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-marta" } });
  });

  it("quien no es de IT, que recibe 403, no la ve", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await visible?.(SESION)).toBe(false);
  });
});
