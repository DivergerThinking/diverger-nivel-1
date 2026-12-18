import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Mostrador } from "./Mostrador.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

const PORTATIL = { id: "e1", nombre: "Portátil 07", estado: "reservado", persona: "ana.lopez@empresa.com", devolucion: "2099-11-20" };
const MONITOR = { id: "e2", nombre: "Monitor 03", estado: "disponible" };
const PROYECTOR = { id: "e3", nombre: "Proyector 02", estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2020-11-20" };
const VENCIDO = { id: "e3", nombre: "Proyector 02", persona: "luis.gil@empresa.com", devolucion: "2020-11-20" };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La API simulada: los equipos, los vencidos y las respuestas de la entrega, del préstamo y de la devolución. */
function simularApi({
  equipos = () => respuesta([PORTATIL, MONITOR, PROYECTOR]),
  vencidos = () => respuesta([VENCIDO]),
  entrega = () => respuesta({}),
  prestamo = () => respuesta({}),
  devolucion = () => respuesta({}),
} = {}) {
  const fetch = vi.fn<typeof globalThis.fetch>((ruta) => {
    if (typeof ruta === "string" && ruta.endsWith("/devolucion")) return Promise.resolve(devolucion());
    if (typeof ruta === "string" && ruta.endsWith("/entrega")) return Promise.resolve(entrega());
    if (typeof ruta === "string" && ruta.endsWith("/prestamo")) return Promise.resolve(prestamo());
    if (ruta === "/api/prestamos/vencidos") return Promise.resolve(vencidos());
    return Promise.resolve(equipos());
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function elegirYEntregar(id: string) {
  await within(await screen.findByRole("grid", { name: "Equipos" })).findByText("Portátil 07");
  const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
  if (!selector) throw new Error("No está el selector del equipo");
  await waitFor(() => {
    expect(selector.querySelector(`option[value="${id}"]`)).toBeTruthy();
  });
  fireEvent.change(selector, { target: { value: id } });
  fireEvent.submit(screen.getByRole("form", { name: "Entregar un equipo" }));
}

describe("pantalla Mostrador de IT: entregar un equipo reservado (HU-PRE-02)", () => {
  it("enseña los equipos con su estado, persona y devolución, y los vencidos, con el token de la sesión", async () => {
    const fetch = simularApi();
    render(<Mostrador sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    const fila = (await within(tabla).findByText("Portátil 07")).closest<HTMLElement>('[role="row"]');
    if (!fila) throw new Error("No está la fila del Portátil 07");
    expect(within(fila).getAllByRole("gridcell").map((c) => c.textContent)).toEqual(["reservado", "ana.lopez@empresa.com", "2099-11-20"]);
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    const vencidos = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(vencidos).findByText("Proyector 02")).toBeTruthy();
    expect(vencidos.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("lleva las marcas del contrato de pantallas: el formulario de la entrega y el selector «id»", async () => {
    simularApi();
    render(<Mostrador sesion={SESION} />);
    await within(await screen.findByRole("grid", { name: "Equipos" })).findByText("Portátil 07");
    expect(screen.getByRole("form", { name: "Entregar un equipo" }).getAttribute("data-operacion")).toBe("prestamos.entregarEquipo");
    expect(document.querySelector('select[name="id"]')).toBeTruthy();
  });

  it("solo deja elegir los equipos reservados", async () => {
    simularApi();
    render(<Mostrador sesion={SESION} />);
    await waitFor(() => {
      const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
      expect(Array.from(selector?.options ?? [], (o) => o.value).filter(Boolean)).toEqual(["e1"]);
    });
  });

  it("entrega el «Portátil 07» con el token de la sesión y lo enseña prestado a ana.lopez@empresa.com con devolución 2099-11-20", async () => {
    const prestado = { ...PORTATIL, estado: "prestado" };
    const fetch = simularApi({ entrega: () => respuesta(prestado) });
    render(<Mostrador sesion={SESION} />);
    await elegirYEntregar("e1");
    expect(await screen.findByText("Has entregado «Portátil 07»: queda prestado a ana.lopez@empresa.com hasta el 2099-11-20.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/entrega", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    await waitFor(() => {
      const fila = within(tabla).getByText("Portátil 07").closest<HTMLElement>('[role="row"]');
      expect(within(fila ?? tabla).getAllByRole("gridcell").map((c) => c.textContent)).toEqual(["prestado", "ana.lopez@empresa.com", "2099-11-20"]);
    });
  });

  for (const [mensaje, status] of [["El equipo no está reservado", 409], ["No existe el equipo", 404], ["Solo IT puede hacer esto.", 403]] as const) {
    it(`enseña tal cual el error de la API «${mensaje}»`, async () => {
      simularApi({ entrega: () => respuesta({ error: mensaje }, status) });
      render(<Mostrador sesion={SESION} />);
      await elegirYEntregar("e1");
      expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
      expect(screen.queryByText(/Has entregado/)).toBeNull();
    });
  }

  it("sin elegir equipo no llama a la entrega y pide que se elija", async () => {
    const fetch = simularApi();
    render(<Mostrador sesion={SESION} />);
    await within(await screen.findByRole("grid", { name: "Equipos" })).findByText("Portátil 07");
    fireEvent.submit(screen.getByRole("form", { name: "Entregar un equipo" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Elige el equipo reservado que vas a entregar.");
    expect(fetch.mock.calls.some(([ruta]) => typeof ruta === "string" && ruta.endsWith("/entrega"))).toBe(false);
  });

  it("enseña tal cual el error de la API al leer los equipos", async () => {
    simularApi({ equipos: () => respuesta({ error: "Inicia sesión con Google." }, 401), vencidos: () => respuesta([]) });
    render(<Mostrador sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });

  it("solo la ve IT: se enseña si puede leer los préstamos vencidos", async () => {
    const pantalla = pantallas.find((p) => p.id === "prestamos-mostrador");
    expect(pantalla?.titulo).toBe("Mostrador de IT");
    simularApi({ vencidos: () => respuesta({ error: "Solo IT puede hacer esto." }, 403) });
    expect(await pantalla?.visible?.(SESION)).toBe(false);
    simularApi();
    expect(await pantalla?.visible?.(SESION)).toBe(true);
  });
});

/** El formulario del préstamo en el mostrador, cuando ya tiene los equipos disponibles. */
async function formularioDePrestamo(id = "e2") {
  await within(await screen.findByRole("grid", { name: "Equipos" })).findByText("Monitor 03");
  const formulario = screen.getByRole("form", { name: "Prestar un equipo" });
  const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
  if (!selector) throw new Error("No está el selector del equipo disponible");
  await waitFor(() => {
    expect(selector.querySelector(`option[value="${id}"]`)).toBeTruthy();
  });
  return { formulario, selector };
}

async function prestar(id: string, persona: string, devolucion: string) {
  const { formulario, selector } = await formularioDePrestamo(id);
  fireEvent.change(selector, { target: { value: id } });
  fireEvent.change(within(formulario).getByLabelText("Persona"), { target: { value: persona } });
  fireEvent.change(within(formulario).getByLabelText("Fecha de devolución"), { target: { value: devolucion } });
  fireEvent.submit(formulario);
}

describe("pantalla Mostrador de IT: prestar un equipo en el mostrador (HU-PRE-03)", () => {
  it("lleva las marcas del contrato de pantallas: el formulario del préstamo, el selector «id» y los campos «persona» y «devolucion»", async () => {
    simularApi();
    render(<Mostrador sesion={SESION} />);
    const { formulario, selector } = await formularioDePrestamo();
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.prestarEquipo");
    expect(selector).toBeTruthy();
    expect(within(formulario).getByLabelText("Persona").getAttribute("name")).toBe("persona");
    expect(within(formulario).getByLabelText("Fecha de devolución").getAttribute("name")).toBe("devolucion");
  });

  it("solo deja elegir los equipos disponibles", async () => {
    simularApi();
    render(<Mostrador sesion={SESION} />);
    const { selector } = await formularioDePrestamo();
    expect(Array.from(selector.options, (o) => o.value).filter(Boolean)).toEqual(["e2"]);
  });

  it("presta el «Monitor 03» a luis.gil@empresa.com con devolución 2099-11-20, con el token de la sesión, y lo enseña prestado", async () => {
    const prestado = { ...MONITOR, estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2099-11-20" };
    const fetch = simularApi({ prestamo: () => respuesta(prestado, 201) });
    render(<Mostrador sesion={SESION} />);
    await prestar("e2", "luis.gil@empresa.com", "2099-11-20");
    expect(await screen.findByText("Has prestado «Monitor 03» a luis.gil@empresa.com hasta el 2099-11-20.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e2/prestamo", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ persona: "luis.gil@empresa.com", devolucion: "2099-11-20" }),
    });
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    await waitFor(() => {
      const fila = within(tabla).getByText("Monitor 03").closest<HTMLElement>('[role="row"]');
      expect(within(fila ?? tabla).getAllByRole("gridcell").map((c) => c.textContent)).toEqual(["prestado", "luis.gil@empresa.com", "2099-11-20"]);
    });
  });

  it("con una devolución que ya ha pasado, vuelve a leer los vencidos y el préstamo aparece entre ellos", async () => {
    const prestado = { ...MONITOR, estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2020-12-10" };
    let vencidos = [VENCIDO];
    const fetch = simularApi({ prestamo: () => respuesta(prestado, 201), vencidos: () => respuesta(vencidos) });
    render(<Mostrador sesion={SESION} />);
    await within(await screen.findByRole("grid", { name: "Préstamos vencidos" })).findByText("Proyector 02");
    vencidos = [VENCIDO, { id: "e2", nombre: "Monitor 03", persona: "luis.gil@empresa.com", devolucion: "2020-12-10" }];
    await prestar("e2", "luis.gil@empresa.com", "2020-12-10");
    expect(await within(screen.getByRole("grid", { name: "Préstamos vencidos" })).findByText("Monitor 03")).toBeTruthy();
    expect(fetch.mock.calls.filter(([ruta]) => ruta === "/api/prestamos/vencidos")).toHaveLength(2);
  });

  for (const [mensaje, status] of [
    ["Faltan la persona o la fecha de devolución", 400],
    ["La fecha de devolución no es válida", 400],
    ["El equipo no está disponible", 409],
    ["No existe el equipo", 404],
  ] as const) {
    it(`enseña tal cual el error de la API «${mensaje}»`, async () => {
      simularApi({ prestamo: () => respuesta({ error: mensaje }, status) });
      render(<Mostrador sesion={SESION} />);
      await prestar("e2", mensaje === "Faltan la persona o la fecha de devolución" ? "" : "luis.gil@empresa.com", "2099-11-20");
      expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
      expect(screen.queryByText(/Has prestado/)).toBeNull();
    });
  }

  it("sin elegir equipo no llama al préstamo y pide que se elija", async () => {
    const fetch = simularApi();
    render(<Mostrador sesion={SESION} />);
    const { formulario } = await formularioDePrestamo();
    fireEvent.submit(formulario);
    expect((await screen.findByRole("alert")).textContent).toBe("Elige el equipo disponible que vas a prestar.");
    expect(fetch.mock.calls.some(([ruta]) => typeof ruta === "string" && ruta.endsWith("/prestamo"))).toBe(false);
  });
});

/** El formulario de la devolución, cuando ya tiene los equipos prestados. */
async function formularioDeDevolucion(id = "e3") {
  await within(await screen.findByRole("grid", { name: "Equipos" })).findByText("Proyector 02");
  const formulario = screen.getByRole("form", { name: "Apuntar una devolución" });
  const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
  if (!selector) throw new Error("No está el selector del equipo prestado");
  await waitFor(() => {
    expect(selector.querySelector(`option[value="${id}"]`)).toBeTruthy();
  });
  return { formulario, selector };
}

async function devolver(id: string) {
  const { formulario, selector } = await formularioDeDevolucion(id);
  fireEvent.change(selector, { target: { value: id } });
  fireEvent.submit(formulario);
}

describe("pantalla Mostrador de IT: apuntar la devolución de un equipo (HU-PRE-04)", () => {
  it("lleva las marcas del contrato de pantallas: el formulario de la devolución y el selector «id»", async () => {
    simularApi();
    render(<Mostrador sesion={SESION} />);
    const { formulario, selector } = await formularioDeDevolucion();
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.registrarDevolucion");
    expect(selector).toBeTruthy();
  });

  it("solo deja elegir los equipos prestados", async () => {
    simularApi();
    render(<Mostrador sesion={SESION} />);
    const { selector } = await formularioDeDevolucion();
    expect(Array.from(selector.options, (o) => o.value).filter(Boolean)).toEqual(["e3"]);
  });

  it("apunta la devolución del «Proyector 02» con el token de la sesión y lo enseña disponible sin persona ni fecha", async () => {
    const disponible = { id: "e3", nombre: "Proyector 02", estado: "disponible" };
    const fetch = simularApi({ devolucion: () => respuesta(disponible) });
    render(<Mostrador sesion={SESION} />);
    await devolver("e3");
    expect(await screen.findByText("Has apuntado la devolución de «Proyector 02»: vuelve a estar disponible.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e3/devolucion", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    await waitFor(() => {
      const fila = within(tabla).getByText("Proyector 02").closest<HTMLElement>('[role="row"]');
      expect(within(fila ?? tabla).getAllByRole("gridcell").map((c) => c.textContent)).toEqual(["disponible", "", ""]);
    });
  });

  it("vuelve a leer los vencidos y el préstamo devuelto deja de aparecer entre ellos", async () => {
    let vencidos: unknown[] = [VENCIDO];
    const fetch = simularApi({ devolucion: () => respuesta({ id: "e3", nombre: "Proyector 02", estado: "disponible" }), vencidos: () => respuesta(vencidos) });
    render(<Mostrador sesion={SESION} />);
    await within(await screen.findByRole("grid", { name: "Préstamos vencidos" })).findByText("Proyector 02");
    vencidos = [];
    await devolver("e3");
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(screen.queryByRole("grid", { name: "Préstamos vencidos" })).toBeNull();
    expect(fetch.mock.calls.filter(([ruta]) => ruta === "/api/prestamos/vencidos")).toHaveLength(2);
  });

  for (const [mensaje, status] of [["El equipo no está prestado", 409], ["No existe el equipo", 404], ["Solo IT puede hacer esto.", 403]] as const) {
    it(`enseña tal cual el error de la API «${mensaje}»`, async () => {
      simularApi({ devolucion: () => respuesta({ error: mensaje }, status) });
      render(<Mostrador sesion={SESION} />);
      await devolver("e3");
      expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
      expect(screen.queryByText(/Has apuntado la devolución/)).toBeNull();
    });
  }

  it("sin elegir equipo no llama a la devolución y pide que se elija", async () => {
    const fetch = simularApi();
    render(<Mostrador sesion={SESION} />);
    const { formulario } = await formularioDeDevolucion();
    fireEvent.submit(formulario);
    expect((await screen.findByRole("alert")).textContent).toBe("Elige el equipo prestado que te han devuelto.");
    expect(fetch.mock.calls.some(([ruta]) => typeof ruta === "string" && ruta.endsWith("/devolucion"))).toBe(false);
  });
});
