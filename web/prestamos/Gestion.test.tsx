import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Gestion } from "./Gestion.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "IT1@Empresa.com", nombre: "IT" } };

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

const PORTATIL = { id: "eq-1", nombre: "Portátil 07", estado: "reservado", persona: "empleado1@empresa.com", devolucion: "2099-12-20" };
const MONITOR = { id: "eq-3", nombre: "Monitor 03", estado: "disponible" };

describe("pantalla Gestión de préstamos", () => {
  it("enseña los préstamos vencidos, pedidos con el token de la sesión", async () => {
    const fetch = simularApi({
      "GET /api/prestamos/vencidos": [{ cuerpo: [{ id: "eq-1", nombre: "Portátil 07", persona: "empleado1@empresa.com", devolucion: "2020-11-01" }] }],
      "GET /api/equipos": [{ cuerpo: [] }],
    });
    render(<Gestion sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    const enTabla = within(tabla);
    expect(enTabla.getByText("Portátil 07")).toBeTruthy();
    expect(enTabla.getByText("empleado1@empresa.com")).toBeTruthy();
    expect(enTabla.getByText("2020-11-01")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin vencidos, enseña la lista vacía con la marca de su operación", async () => {
    simularApi({ "GET /api/prestamos/vencidos": [{ cuerpo: [] }], "GET /api/equipos": [{ cuerpo: [] }] });
    render(<Gestion sesion={SESION} />);
    expect((await screen.findByText("No hay préstamos vencidos.")).getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("enseña los equipos con su estado, la persona y la devolución, pedidos con el token de la sesión", async () => {
    const fetch = simularApi({ "GET /api/prestamos/vencidos": [{ cuerpo: [] }], "GET /api/equipos": [{ cuerpo: [PORTATIL, MONITOR] }] });
    render(<Gestion sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    const enTabla = within(tabla);
    expect(enTabla.getByText("Portátil 07")).toBeTruthy();
    expect(enTabla.getByText("reservado")).toBeTruthy();
    expect(enTabla.getByText("empleado1@empresa.com")).toBeTruthy();
    expect(enTabla.getByText("2099-12-20")).toBeTruthy();
    expect(enTabla.getByText("Monitor 03")).toBeTruthy();
    expect(enTabla.getByText("disponible")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin equipos, enseña la lista vacía con la marca de su operación", async () => {
    simularApi({ "GET /api/prestamos/vencidos": [{ cuerpo: [] }], "GET /api/equipos": [{ cuerpo: [] }] });
    render(<Gestion sesion={SESION} />);
    expect((await screen.findByText("No hay equipos.")).getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("enseña tal cual el 403 «Solo IT puede hacer esto.»", async () => {
    simular({ error: "Solo IT puede hacer esto." }, 403);
    render(<Gestion sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });
});

const entregar = () => {
  fireEvent.submit(screen.getByRole("form", { name: "Entregar un equipo" }));
};

describe("entregar un equipo reservado (HU-PRE-02)", () => {
  it("el formulario lleva la marca de la operación y solo deja elegir equipos reservados", async () => {
    simularApi({ "GET /api/prestamos/vencidos": [{ cuerpo: [] }], "GET /api/equipos": [{ cuerpo: [MONITOR, PORTATIL] }] });
    render(<Gestion sesion={SESION} />);
    const formulario = await screen.findByRole("form", { name: "Entregar un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.entregarEquipo");
    const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
    expect(selector?.value).toBe("eq-1");
    expect([...(selector?.options ?? [])].map((o) => o.value).filter(Boolean)).toEqual(["eq-1"]);
  });

  it("entrega el equipo elegido con el token de la sesión y lo enseña prestado", async () => {
    const prestado = { ...PORTATIL, estado: "prestado" };
    const fetch = simularApi({
      "GET /api/prestamos/vencidos": [{ cuerpo: [] }],
      "GET /api/equipos": [{ cuerpo: [PORTATIL, MONITOR] }, { cuerpo: [prestado, MONITOR] }],
      "POST /api/equipos/eq-1/entrega": [{ cuerpo: prestado }],
    });
    render(<Gestion sesion={SESION} />);
    await screen.findByRole("form", { name: "Entregar un equipo" });
    entregar();
    expect((await screen.findByRole("status")).textContent).toContain("«Portátil 07» prestado a empleado1@empresa.com hasta el 2099-12-20");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/entrega", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
    await waitFor(() => {
      expect(within(screen.getByRole("grid", { name: "Equipos" })).getByText("prestado")).toBeTruthy();
    });
  });

  it("enseña tal cual el 409 «El equipo no está reservado»", async () => {
    simularApi({
      "GET /api/prestamos/vencidos": [{ cuerpo: [] }],
      "GET /api/equipos": [{ cuerpo: [PORTATIL] }],
      "POST /api/equipos/eq-1/entrega": [{ cuerpo: { error: "El equipo no está reservado" }, status: 409 }],
    });
    render(<Gestion sesion={SESION} />);
    await screen.findByRole("form", { name: "Entregar un equipo" });
    entregar();
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está reservado");
  });

  it("enseña tal cual el 404 «No existe el equipo»", async () => {
    simularApi({
      "GET /api/prestamos/vencidos": [{ cuerpo: [] }],
      "GET /api/equipos": [{ cuerpo: [PORTATIL] }],
      "POST /api/equipos/eq-1/entrega": [{ cuerpo: { error: "No existe el equipo" }, status: 404 }],
    });
    render(<Gestion sesion={SESION} />);
    await screen.findByRole("form", { name: "Entregar un equipo" });
    entregar();
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
  });
});

const formularioDePrestamo = () => screen.findByRole("form", { name: "Prestar en el mostrador" });

async function rellenarPrestamo(persona: string, devolucion: string) {
  const formulario = within(await formularioDePrestamo());
  fireEvent.change(formulario.getByLabelText("Persona"), { target: { value: persona } });
  fireEvent.change(formulario.getByLabelText("Fecha de devolución"), { target: { value: devolucion } });
}

const prestar = async () => {
  fireEvent.submit(await formularioDePrestamo());
};

describe("prestar un equipo en el mostrador (HU-PRE-03)", () => {
  it("el formulario lleva la marca de la operación, sus campos se llaman como en el contrato y solo deja elegir equipos disponibles", async () => {
    simularApi({ "GET /api/prestamos/vencidos": [{ cuerpo: [] }], "GET /api/equipos": [{ cuerpo: [PORTATIL, MONITOR] }] });
    render(<Gestion sesion={SESION} />);
    const formulario = await formularioDePrestamo();
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.prestarEquipo");
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    expect(selector?.value).toBe("eq-3");
    expect([...(selector?.options ?? [])].map((o) => o.value).filter(Boolean)).toEqual(["eq-3"]);
    expect(formulario.querySelector('input[name="persona"]')).toBeTruthy();
    expect(formulario.querySelector('input[name="devolucion"]')).toBeTruthy();
  });

  it("presta el equipo elegido a la persona con la devolución, con el token de la sesión, y lo enseña prestado", async () => {
    const prestado = { ...MONITOR, estado: "prestado", persona: "empleado2@empresa.com", devolucion: "2099-12-20" };
    const fetch = simularApi({
      "GET /api/prestamos/vencidos": [{ cuerpo: [] }],
      "GET /api/equipos": [{ cuerpo: [MONITOR] }, { cuerpo: [prestado] }],
      "POST /api/equipos/eq-3/prestamo": [{ cuerpo: prestado, status: 201 }],
    });
    render(<Gestion sesion={SESION} />);
    await rellenarPrestamo("empleado2@empresa.com", "2099-12-20");
    await prestar();
    expect((await screen.findByRole("status")).textContent).toContain("«Monitor 03» prestado a empleado2@empresa.com hasta el 2099-12-20");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-3/prestamo", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ persona: "empleado2@empresa.com", devolucion: "2099-12-20" }),
    });
    await waitFor(() => {
      expect(within(screen.getByRole("grid", { name: "Equipos" })).getByText("prestado")).toBeTruthy();
    });
  });

  it.each([
    [409, "El equipo no está disponible"],
    [400, "Faltan la persona o la fecha de devolución"],
    [400, "La fecha de devolución no es válida"],
    [404, "No existe el equipo"],
    [403, "Solo IT puede hacer esto."],
  ])("enseña tal cual el %i «%s»", async (status, error) => {
    simularApi({
      "GET /api/prestamos/vencidos": [{ cuerpo: [] }],
      "GET /api/equipos": [{ cuerpo: [MONITOR] }],
      "POST /api/equipos/eq-3/prestamo": [{ cuerpo: { error }, status }],
    });
    render(<Gestion sesion={SESION} />);
    await rellenarPrestamo("empleado2@empresa.com", "2099-12-20");
    await prestar();
    expect((await screen.findByRole("alert")).textContent).toBe(error);
  });
});

const PROYECTOR = { id: "eq-2", nombre: "Proyector 02", estado: "prestado", persona: "empleado2@empresa.com", devolucion: "2099-12-20" };

const formularioDeDevolucion = () => screen.findByRole("form", { name: "Apuntar una devolución" });

const devolver = async () => {
  fireEvent.submit(await formularioDeDevolucion());
};

describe("apuntar la devolución de un equipo (HU-PRE-04)", () => {
  it("el formulario lleva la marca de la operación y solo deja elegir equipos prestados", async () => {
    simularApi({ "GET /api/prestamos/vencidos": [{ cuerpo: [] }], "GET /api/equipos": [{ cuerpo: [PORTATIL, MONITOR, PROYECTOR] }] });
    render(<Gestion sesion={SESION} />);
    const formulario = await formularioDeDevolucion();
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.registrarDevolucion");
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    expect(selector?.value).toBe("eq-2");
    expect([...(selector?.options ?? [])].map((o) => o.value).filter(Boolean)).toEqual(["eq-2"]);
  });

  it("apunta la devolución del equipo elegido con el token de la sesión y lo enseña disponible", async () => {
    const disponible = { id: "eq-2", nombre: "Proyector 02", estado: "disponible" };
    const fetch = simularApi({
      "GET /api/prestamos/vencidos": [{ cuerpo: [] }],
      "GET /api/equipos": [{ cuerpo: [PROYECTOR] }, { cuerpo: [disponible] }],
      "POST /api/equipos/eq-2/devolucion": [{ cuerpo: disponible }],
    });
    render(<Gestion sesion={SESION} />);
    await devolver();
    expect((await screen.findByRole("status")).textContent).toContain("«Proyector 02» devuelto: vuelve a estar disponible.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-2/devolucion", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
    await waitFor(() => {
      expect(within(screen.getByRole("grid", { name: "Equipos" })).getByText("disponible")).toBeTruthy();
    });
  });

  it.each([
    [409, "El equipo no está prestado"],
    [404, "No existe el equipo"],
    [403, "Solo IT puede hacer esto."],
  ])("enseña tal cual el %i «%s»", async (status, error) => {
    simularApi({
      "GET /api/prestamos/vencidos": [{ cuerpo: [] }],
      "GET /api/equipos": [{ cuerpo: [PROYECTOR] }],
      "POST /api/equipos/eq-2/devolucion": [{ cuerpo: { error }, status }],
    });
    render(<Gestion sesion={SESION} />);
    await devolver();
    expect((await screen.findByRole("alert")).textContent).toBe(error);
  });
});

describe("visibilidad de la gestión de préstamos (HU-ACC-02)", () => {
  const gestion = pantallas.find((p) => p.id === "prestamos-gestion");

  it("es la pantalla Gestion", () => {
    expect(gestion?.Componente).toBe(Gestion);
  });

  it("la ve una cuenta de IT, porque GET /api/prestamos/vencidos le responde bien", async () => {
    const fetch = simular([]);
    expect(await gestion?.visible?.(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("no la ve quien recibe 403 «Solo IT puede hacer esto.»", async () => {
    simular({ error: "Solo IT puede hacer esto." }, 403);
    expect(await gestion?.visible?.(SESION)).toBe(false);
  });
});
