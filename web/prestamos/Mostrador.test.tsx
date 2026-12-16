import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Mostrador } from "./Mostrador.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-marta", persona: { email: "marta.ruiz@empresa.com", nombre: "Marta" } };
const PORTATIL = "6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
const MONITOR = "0b6f2c1e-3d4a-4b5c-9d8e-7f6a5b4c3d2e";
const LUIS = "luis.gomez@empresa.com";

const RESERVADO = { id: PORTATIL, nombre: "Portátil 07", estado: "reservado", persona: LUIS, devolucion: "2099-11-20" };
const PRESTADO = { ...RESERVADO, estado: "prestado" };
const DISPONIBLE = { id: MONITOR, nombre: "Monitor 12", estado: "disponible" };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const VENCIDO = { id: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d", nombre: "Proyector 03", persona: "ana.perez@empresa.com", devolucion: "2020-01-10" };

/**
 * Simula la API: GET /api/equipos da la lista, GET /api/prestamos/vencidos da `vencidos` y la entrega responde lo que
 * diga `entrega`; si sale bien, el equipo queda prestado.
 */
function servidor(entrega: () => Response, vencidos: () => Response = () => respuesta([VENCIDO])) {
  let lista: unknown[] = [DISPONIBLE, RESERVADO];
  const fetch = vi.fn((ruta: string) => {
    if (ruta === "/api/equipos") return Promise.resolve(respuesta(lista));
    if (ruta === "/api/prestamos/vencidos") return Promise.resolve(vencidos());
    const contestacion = entrega();
    if (contestacion.ok) lista = [DISPONIBLE, PRESTADO];
    return Promise.resolve(contestacion);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

/** La fila de un equipo en la tabla, cuando ya ha llegado: el mismo nombre puede estar también en el selector. */
async function filaDe(nombre: string) {
  const tabla = await screen.findByRole("grid", { name: "Equipos" });
  return (await within(tabla).findByText(nombre)).closest("[role=row]");
}

function selectorDelEquipo(): HTMLSelectElement {
  const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
  if (!selector) throw new Error("No está el selector del equipo");
  return selector;
}

async function elegirYEntregar(id: string | null) {
  await filaDe("Portátil 07");
  if (id) fireEvent.change(selectorDelEquipo(), { target: { value: id } });
  fireEvent.submit(screen.getByRole("form", { name: "Entregar un equipo" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Mostrador: la tabla de los equipos", () => {
  it("pide la lista con el token de la sesión y enseña cada equipo con su estado, persona y devolución", async () => {
    const fetch = servidor(() => respuesta({}, 200));
    render(<Mostrador sesion={SESION} />);
    const fila = await filaDe("Portátil 07");
    expect(fila?.textContent).toContain("reservado");
    expect(fila?.textContent).toContain(LUIS);
    expect(fila?.textContent).toContain("2099-11-20");
    expect((await filaDe("Monitor 12"))?.textContent).toContain("disponible");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-marta" } });
    expect(screen.getByRole("grid", { name: "Equipos" }).getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("sin equipos ni vencidos lo dice, con la marca de cada operación", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Mostrador sesion={SESION} />);
    expect((await screen.findByText("No hay equipos dados de alta.")).getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect((await screen.findByText("No hay préstamos vencidos.")).getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("si la lista falla, enseña el mensaje de la API tal cual", async () => {
    vi.stubGlobal("fetch", (ruta: string) =>
      Promise.resolve(ruta === "/api/equipos" ? respuesta({ error: "Inicia sesión con Google." }, 401) : respuesta([])),
    );
    render(<Mostrador sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pantalla Mostrador: los préstamos vencidos", () => {
  it("los pide con el token de la sesión y los enseña con su equipo, persona y devolución, con la marca de la operación", async () => {
    const fetch = servidor(() => respuesta({}, 200));
    render(<Mostrador sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    const fila = (await within(tabla).findByText("Proyector 03")).closest("[role=row]");
    expect(fila?.textContent).toContain("ana.perez@empresa.com");
    expect(fila?.textContent).toContain("2020-01-10");
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-marta" } });
  });

  it("si fallan, enseña el mensaje de la API tal cual", async () => {
    servidor(
      () => respuesta({}, 200),
      () => respuesta({ error: "Solo IT puede hacer esto." }, 403),
    );
    render(<Mostrador sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });
});

describe("pantalla Mostrador: entregar un equipo reservado (HU-PRE-02)", () => {
  it("entrega «Portátil 07» con el token de la sesión y la tabla lo enseña prestado a «luis.gomez@empresa.com»", async () => {
    const fetch = servidor(() => respuesta(PRESTADO, 200));
    render(<Mostrador sesion={SESION} />);
    await elegirYEntregar(PORTATIL);
    expect((await screen.findByRole("status")).textContent).toBe("«Portátil 07» queda prestado a luis.gomez@empresa.com hasta el 2099-11-20.");
    expect(fetch).toHaveBeenCalledWith(`/api/equipos/${PORTATIL}/entrega`, { method: "POST", headers: { authorization: "Bearer token-de-marta" } });
    await waitFor(() => {
      const fila = within(screen.getByRole("grid", { name: "Equipos" })).getByText("Portátil 07").closest("[role=row]");
      expect(fila?.textContent).toContain("prestado");
      expect(fila?.textContent).toContain(LUIS);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("solo ofrece los equipos reservados, con la persona que los ha pedido", async () => {
    servidor(() => respuesta({}, 200));
    render(<Mostrador sesion={SESION} />);
    await filaDe("Portátil 07");
    await waitFor(() => {
      const opciones = [...selectorDelEquipo().options].map((o) => o.textContent);
      expect(opciones).toContain(`Portátil 07 (${LUIS})`);
      expect(opciones.some((o) => o.includes("Monitor 12"))).toBe(false);
    });
  });

  it("después de entregarlo, ya no lo ofrece para entregar", async () => {
    servidor(() => respuesta(PRESTADO, 200));
    render(<Mostrador sesion={SESION} />);
    await elegirYEntregar(PORTATIL);
    await screen.findByRole("status");
    await waitFor(() => {
      const opciones = [...selectorDelEquipo().options].map((o) => o.textContent);
      expect(opciones.some((o) => o.includes("Portátil 07"))).toBe(false);
    });
  });

  it.each([
    [409, "El equipo no está reservado"],
    [404, "No existe el equipo"],
    [403, "Solo IT puede hacer esto."],
  ])("si la API responde %i, enseña «%s» tal cual", async (status, mensaje) => {
    servidor(() => respuesta({ error: mensaje }, status));
    render(<Mostrador sesion={SESION} />);
    await elegirYEntregar(PORTATIL);
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("sin elegir equipo no llama a la API y pide que se elija uno", async () => {
    const fetch = servidor(() => respuesta({}, 200));
    render(<Mostrador sesion={SESION} />);
    await elegirYEntregar(null);
    expect((await screen.findByRole("alert")).textContent).toBe("Elige el equipo reservado que vas a entregar.");
    expect(fetch.mock.calls.some(([ruta]) => ruta.endsWith("/entrega"))).toBe(false);
  });

  it("lleva las marcas del contrato de pantallas en el formulario y su selector", async () => {
    servidor(() => respuesta({}, 200));
    render(<Mostrador sesion={SESION} />);
    await filaDe("Portátil 07");
    expect(screen.getByRole("form", { name: "Entregar un equipo" }).getAttribute("data-operacion")).toBe("prestamos.entregarEquipo");
    expect(selectorDelEquipo().getAttribute("name")).toBe("id");
  });
});

const ANA = "ana.perez@empresa.com";
const PRESTADO_A_ANA = { id: MONITOR, nombre: "Monitor 12", estado: "prestado", persona: ANA, devolucion: "2099-11-20" };

/**
 * Simula la API para el préstamo en el mostrador: GET /api/equipos da la lista, GET /api/prestamos/vencidos ninguno y
 * el préstamo responde lo que diga `prestamo`; si sale bien, «Monitor 12» queda prestado a «ana.perez@empresa.com».
 */
function servidorDePrestamos(prestamo: () => Response) {
  let lista: unknown[] = [DISPONIBLE, RESERVADO];
  const fetch = vi.fn((ruta: string) => {
    if (ruta === "/api/equipos") return Promise.resolve(respuesta(lista));
    if (ruta === "/api/prestamos/vencidos") return Promise.resolve(respuesta([]));
    const contestacion = prestamo();
    if (contestacion.ok) lista = [PRESTADO_A_ANA, RESERVADO];
    return Promise.resolve(contestacion);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const formularioDePrestamo = () => screen.getByRole("form", { name: "Prestar un equipo" });

function selectorDelPrestamo(): HTMLSelectElement {
  const selector = formularioDePrestamo().querySelector<HTMLSelectElement>('select[name="id"]');
  if (!selector) throw new Error("No está el selector del equipo que se presta");
  return selector;
}

async function elegirYPrestar(id: string | null, persona: string, devolucion: string) {
  await filaDe("Monitor 12");
  if (id) fireEvent.change(selectorDelPrestamo(), { target: { value: id } });
  fireEvent.change(screen.getByLabelText("Persona"), { target: { value: persona } });
  fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: devolucion } });
  fireEvent.submit(formularioDePrestamo());
}

describe("pantalla Mostrador: prestar un equipo disponible (HU-PRE-03)", () => {
  it("presta «Monitor 12» a «ana.perez@empresa.com» con el token de la sesión y la tabla lo enseña prestado a su nombre", async () => {
    const fetch = servidorDePrestamos(() => respuesta(PRESTADO_A_ANA, 201));
    render(<Mostrador sesion={SESION} />);
    await elegirYPrestar(MONITOR, ANA, "2099-11-20");
    expect((await screen.findByRole("status")).textContent).toBe("«Monitor 12» queda prestado a ana.perez@empresa.com hasta el 2099-11-20.");
    expect(fetch).toHaveBeenCalledWith(`/api/equipos/${MONITOR}/prestamo`, {
      method: "POST",
      headers: { authorization: "Bearer token-de-marta", "content-type": "application/json" },
      body: JSON.stringify({ persona: ANA, devolucion: "2099-11-20" }),
    });
    await waitFor(() => {
      const fila = within(screen.getByRole("grid", { name: "Equipos" })).getByText("Monitor 12").closest("[role=row]");
      expect(fila?.textContent).toContain("prestado");
      expect(fila?.textContent).toContain(ANA);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("deja poner una fecha de devolución anterior a hoy", async () => {
    const fetch = servidorDePrestamos(() => respuesta({ ...PRESTADO_A_ANA, devolucion: "2020-01-10" }, 201));
    render(<Mostrador sesion={SESION} />);
    await elegirYPrestar(MONITOR, ANA, "2020-01-10");
    expect((await screen.findByRole("status")).textContent).toBe("«Monitor 12» queda prestado a ana.perez@empresa.com hasta el 2020-01-10.");
    expect(fetch.mock.calls.some(([ruta]) => ruta.endsWith("/prestamo"))).toBe(true);
  });

  it("solo ofrece los equipos disponibles y, después de prestarlo, ya no lo ofrece", async () => {
    servidorDePrestamos(() => respuesta(PRESTADO_A_ANA, 201));
    render(<Mostrador sesion={SESION} />);
    await filaDe("Monitor 12");
    await waitFor(() => {
      const opciones = [...selectorDelPrestamo().options].map((o) => o.textContent);
      expect(opciones).toContain("Monitor 12");
      expect(opciones.some((o) => o.includes("Portátil 07"))).toBe(false);
    });
    await elegirYPrestar(MONITOR, ANA, "2099-11-20");
    await screen.findByRole("status");
    await waitFor(() => {
      const opciones = [...selectorDelPrestamo().options].map((o) => o.textContent);
      expect(opciones.some((o) => o.includes("Monitor 12"))).toBe(false);
    });
  });

  it.each([
    [400, "Faltan la persona o la fecha de devolución"],
    [400, "La fecha de devolución no es válida"],
    [409, "El equipo no está disponible"],
    [404, "No existe el equipo"],
    [403, "Solo IT puede hacer esto."],
  ])("si la API responde %i, enseña «%s» tal cual", async (status, mensaje) => {
    servidorDePrestamos(() => respuesta({ error: mensaje }, status));
    render(<Mostrador sesion={SESION} />);
    await elegirYPrestar(MONITOR, ANA, "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("sin persona llama igual a la API, que dice lo que falta", async () => {
    const fetch = servidorDePrestamos(() => respuesta({ error: "Faltan la persona o la fecha de devolución" }, 400));
    render(<Mostrador sesion={SESION} />);
    await elegirYPrestar(MONITOR, "", "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("Faltan la persona o la fecha de devolución");
    expect(fetch).toHaveBeenCalledWith(`/api/equipos/${MONITOR}/prestamo`, expect.objectContaining({ body: JSON.stringify({ persona: "", devolucion: "2099-11-20" }) }));
  });

  it("sin elegir equipo no llama a la API y pide que se elija uno", async () => {
    const fetch = servidorDePrestamos(() => respuesta({}, 201));
    render(<Mostrador sesion={SESION} />);
    await elegirYPrestar(null, ANA, "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("Elige el equipo disponible que vas a prestar.");
    expect(fetch.mock.calls.some(([ruta]) => ruta.endsWith("/prestamo"))).toBe(false);
  });

  it("lleva las marcas del contrato de pantallas en el formulario, su selector y sus campos", async () => {
    servidorDePrestamos(() => respuesta({}, 201));
    render(<Mostrador sesion={SESION} />);
    await filaDe("Monitor 12");
    expect(formularioDePrestamo().getAttribute("data-operacion")).toBe("prestamos.prestarEquipo");
    expect(selectorDelPrestamo().getAttribute("name")).toBe("id");
    expect(screen.getByLabelText("Persona").getAttribute("name")).toBe("persona");
    expect(screen.getByLabelText("Fecha de devolución").getAttribute("name")).toBe("devolucion");
  });
});

const PRESTADO_DE_ANA = { id: PORTATIL, nombre: "Portátil 07", estado: "prestado", persona: ANA, devolucion: "2099-11-20" };
const DEVUELTO = { id: PORTATIL, nombre: "Portátil 07", estado: "disponible" };

/**
 * Simula la API para la devolución: GET /api/equipos da la lista, GET /api/prestamos/vencidos ninguno y la devolución
 * responde lo que diga `devolucion`; si sale bien, «Portátil 07» vuelve a estar disponible.
 */
function servidorDeDevoluciones(devolucion: () => Response) {
  let lista: unknown[] = [DISPONIBLE, PRESTADO_DE_ANA];
  const fetch = vi.fn((ruta: string) => {
    if (ruta === "/api/equipos") return Promise.resolve(respuesta(lista));
    if (ruta === "/api/prestamos/vencidos") return Promise.resolve(respuesta([]));
    const contestacion = devolucion();
    if (contestacion.ok) lista = [DISPONIBLE, DEVUELTO];
    return Promise.resolve(contestacion);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const formularioDeDevolucion = () => screen.getByRole("form", { name: "Apuntar una devolución" });

function selectorDeLaDevolucion(): HTMLSelectElement {
  const selector = formularioDeDevolucion().querySelector<HTMLSelectElement>('select[name="id"]');
  if (!selector) throw new Error("No está el selector del equipo que se devuelve");
  return selector;
}

const opcionesDeLaDevolucion = () => [...selectorDeLaDevolucion().options].map((o) => o.textContent);

async function elegirYDevolver(id: string | null) {
  await filaDe("Portátil 07");
  if (id) fireEvent.change(selectorDeLaDevolucion(), { target: { value: id } });
  fireEvent.submit(formularioDeDevolucion());
}

describe("pantalla Mostrador: apuntar la devolución de un equipo prestado (HU-PRE-04)", () => {
  it("apunta la devolución de «Portátil 07» con el token de la sesión y la tabla lo enseña disponible, sin persona ni devolución", async () => {
    const fetch = servidorDeDevoluciones(() => respuesta(DEVUELTO, 200));
    render(<Mostrador sesion={SESION} />);
    await elegirYDevolver(PORTATIL);
    expect((await screen.findByRole("status")).textContent).toBe("«Portátil 07» vuelve a estar disponible.");
    expect(fetch).toHaveBeenCalledWith(`/api/equipos/${PORTATIL}/devolucion`, { method: "POST", headers: { authorization: "Bearer token-de-marta" } });
    await waitFor(() => {
      const fila = within(screen.getByRole("grid", { name: "Equipos" })).getByText("Portátil 07").closest("[role=row]");
      expect(fila?.textContent).toContain("disponible");
      expect(fila?.textContent).not.toContain(ANA);
      expect(fila?.textContent).not.toContain("2099-11-20");
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("solo ofrece los equipos prestados, con la persona que los tiene, y después de devolverlo ya no lo ofrece", async () => {
    servidorDeDevoluciones(() => respuesta(DEVUELTO, 200));
    render(<Mostrador sesion={SESION} />);
    await filaDe("Portátil 07");
    await waitFor(() => {
      expect(opcionesDeLaDevolucion()).toContain(`Portátil 07 (${ANA})`);
      expect(opcionesDeLaDevolucion().some((o) => o.includes("Monitor 12"))).toBe(false);
    });
    await elegirYDevolver(PORTATIL);
    await screen.findByRole("status");
    await waitFor(() => {
      expect(opcionesDeLaDevolucion().some((o) => o.includes("Portátil 07"))).toBe(false);
    });
  });

  it.each([
    [409, "El equipo no está prestado"],
    [404, "No existe el equipo"],
    [403, "Solo IT puede hacer esto."],
  ])("si la API responde %i, enseña «%s» tal cual", async (status, mensaje) => {
    servidorDeDevoluciones(() => respuesta({ error: mensaje }, status));
    render(<Mostrador sesion={SESION} />);
    await elegirYDevolver(PORTATIL);
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("sin elegir equipo no llama a la API y pide que se elija uno", async () => {
    const fetch = servidorDeDevoluciones(() => respuesta(DEVUELTO, 200));
    render(<Mostrador sesion={SESION} />);
    await elegirYDevolver(null);
    expect((await screen.findByRole("alert")).textContent).toBe("Elige el equipo prestado que te han devuelto.");
    expect(fetch.mock.calls.some(([ruta]) => ruta.endsWith("/devolucion"))).toBe(false);
  });

  it("lleva las marcas del contrato de pantallas en el formulario y su selector", async () => {
    servidorDeDevoluciones(() => respuesta(DEVUELTO, 200));
    render(<Mostrador sesion={SESION} />);
    await filaDe("Portátil 07");
    expect(formularioDeDevolucion().getAttribute("data-operacion")).toBe("prestamos.devolverEquipo");
    expect(selectorDeLaDevolucion().getAttribute("name")).toBe("id");
  });
});

describe("pantalla Mostrador: quién la ve", () => {
  const visible = pantallas.find((p) => p.id === "prestamos-mostrador")?.visible;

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
