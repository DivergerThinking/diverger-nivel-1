import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Gestion } from "./Gestion.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

const RESERVADO = { id: "e1", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
const PRESTADO = { ...RESERVADO, estado: "prestado" };
const DISPONIBLE = { id: "e2", nombre: "Monitor 02", estado: "disponible" };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/**
 * Simula la API: GET /api/equipos responde la lista de cada momento, GET /api/prestamos/vencidos responde `vencidos` y
 * cualquier otra llamada (la acción de la persona) responde `entrega`.
 */
function simularApi(
  equipos: () => unknown[],
  entrega: () => Response = () => respuesta({ error: "No se esperaba" }, 500),
  vencidos: () => Response = () => respuesta([]),
) {
  const fetch = vi.fn((ruta: string, opciones: { method: string }) => {
    if (ruta === "/api/equipos" && opciones.method === "GET") return Promise.resolve(respuesta(equipos()));
    if (ruta === "/api/prestamos/vencidos" && opciones.method === "GET") return Promise.resolve(vencidos());
    return Promise.resolve(entrega());
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const tablaDeEquipos = () => screen.findByRole("grid", { name: "Equipos" });
const formularioDeEntrega = () => screen.findByRole("form", { name: "Entregar un equipo" });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Gestión de préstamos (HU-PRE-02)", () => {
  it("pide los equipos con el token de la sesión y enseña nombre, estado, persona y devolución", async () => {
    const fetch = simularApi(() => [DISPONIBLE, RESERVADO]);
    render(<Gestion sesion={SESION} />);
    const tabla = await tablaDeEquipos();
    const fila = (await within(tabla).findByText("Portátil 07")).closest("[role=row]");
    expect(fila?.textContent).toContain("reservado");
    expect(fila?.textContent).toContain("ana.perez@empresa.com");
    expect(fila?.textContent).toContain("2099-11-20");
    expect(await within(tabla).findByText("Monitor 02")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("entrega el equipo reservado con el token de la sesión y lo enseña prestado a la misma persona y fecha", async () => {
    let lista: unknown[] = [DISPONIBLE, RESERVADO];
    const fetch = simularApi(
      () => lista,
      () => {
        lista = [DISPONIBLE, PRESTADO];
        return respuesta(PRESTADO);
      },
    );
    render(<Gestion sesion={SESION} />);
    fireEvent.submit(await formularioDeEntrega());
    const aviso = await screen.findByRole("status");
    expect(aviso.textContent).toContain("Portátil 07");
    expect(aviso.textContent).toContain("ana.perez@empresa.com");
    expect(aviso.textContent).toContain("2099-11-20");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/entrega", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
    const tabla = await tablaDeEquipos();
    const fila = (await within(tabla).findByText("prestado")).closest("[role=row]");
    expect(fila?.textContent).toContain("Portátil 07");
    expect(fila?.textContent).toContain("ana.perez@empresa.com");
    expect(fila?.textContent).toContain("2099-11-20");
  });

  it("solo ofrece para entregar los equipos reservados y entrega el que elige IT", async () => {
    const otro = { id: "e3", nombre: "Proyector 01", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-12-01" };
    const fetch = simularApi(
      () => [DISPONIBLE, RESERVADO, otro],
      () => respuesta({ ...otro, estado: "prestado" }),
    );
    render(<Gestion sesion={SESION} />);
    await formularioDeEntrega();
    const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
    expect([...(selector?.options ?? [])].map((o) => o.value).filter(Boolean)).toEqual(["e1", "e3"]);
    if (selector) fireEvent.change(selector, { target: { value: "e3" } });
    fireEvent.submit(await formularioDeEntrega());
    expect(await screen.findByRole("status")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e3/entrega", expect.objectContaining({ method: "POST" }));
  });

  it("lleva las marcas del contrato de pantallas: el formulario de la entrega y el equipo", async () => {
    simularApi(() => [RESERVADO]);
    render(<Gestion sesion={SESION} />);
    const formulario = await formularioDeEntrega();
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.entregarEquipo");
    expect(document.querySelector<HTMLSelectElement>('select[name="id"]')?.value).toBe("e1");
  });

  it("sin equipos reservados no enseña el formulario de entrega", async () => {
    simularApi(() => [DISPONIBLE]);
    render(<Gestion sesion={SESION} />);
    expect(await screen.findByText("No hay equipos reservados para entregar.")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Entregar un equipo" })).toBeNull();
  });

  it("sin equipos enseña la lista vacía con la marca de prestamos.listarEquipos", async () => {
    simularApi(() => []);
    render(<Gestion sesion={SESION} />);
    const vacia = await screen.findByText("No hay equipos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it.each([
    { status: 409, mensaje: "El equipo no está reservado" },
    { status: 404, mensaje: "No existe el equipo" },
    { status: 403, mensaje: "Solo IT puede hacer esto." },
  ])("si la API responde $status, enseña tal cual «$mensaje»", async ({ status, mensaje }) => {
    simularApi(
      () => [RESERVADO],
      () => respuesta({ error: mensaje }, status),
    );
    render(<Gestion sesion={SESION} />);
    fireEvent.submit(await formularioDeEntrega());
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });

  it("si la lista falla, enseña tal cual el mensaje de la API", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401))));
    render(<Gestion sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pantalla Gestión de préstamos: prestar en el mostrador (HU-PRE-03)", () => {
  const formularioDePrestamo = () => screen.findByRole("form", { name: "Prestar un equipo" });

  async function prestar(persona: string, devolucion: string) {
    const formulario = await formularioDePrestamo();
    fireEvent.change(within(formulario).getByLabelText("Persona"), { target: { value: persona } });
    fireEvent.change(within(formulario).getByLabelText("Fecha de devolución"), { target: { value: devolucion } });
    fireEvent.submit(formulario);
  }

  it("presta el equipo disponible a la persona con el token de la sesión y lo enseña prestado", async () => {
    const PRESTADO_A_ANA = { id: "e2", nombre: "Monitor 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" };
    let lista: unknown[] = [DISPONIBLE, RESERVADO];
    const fetch = simularApi(
      () => lista,
      () => {
        lista = [PRESTADO_A_ANA, RESERVADO];
        return respuesta(PRESTADO_A_ANA, 201);
      },
    );
    render(<Gestion sesion={SESION} />);
    await prestar("ana.perez@empresa.com", "2020-11-20");
    const aviso = await screen.findByRole("status");
    expect(aviso.textContent).toContain("Monitor 02");
    expect(aviso.textContent).toContain("ana.perez@empresa.com");
    expect(aviso.textContent).toContain("2020-11-20");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e2/prestamo", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ persona: "ana.perez@empresa.com", devolucion: "2020-11-20" }),
    });
    const tabla = await tablaDeEquipos();
    const fila = (await within(tabla).findByText("2020-11-20")).closest("[role=row]");
    expect(fila?.textContent).toContain("Monitor 02");
    expect(fila?.textContent).toContain("prestado");
  });

  it("solo ofrece para prestar los equipos disponibles y presta el que elige IT", async () => {
    const otro = { id: "e4", nombre: "Ratón 03", estado: "disponible" };
    const fetch = simularApi(
      () => [DISPONIBLE, RESERVADO, otro],
      () => respuesta({ ...otro, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, 201),
    );
    render(<Gestion sesion={SESION} />);
    const formulario = await formularioDePrestamo();
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    expect([...(selector?.options ?? [])].map((o) => o.value).filter(Boolean)).toEqual(["e2", "e4"]);
    if (selector) fireEvent.change(selector, { target: { value: "e4" } });
    await prestar("ana.perez@empresa.com", "2099-11-20");
    expect(await screen.findByRole("status")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e4/prestamo", expect.objectContaining({ method: "POST" }));
  });

  it("lleva las marcas del contrato de pantallas: el formulario del préstamo, el equipo, la persona y la devolución", async () => {
    simularApi(() => [DISPONIBLE]);
    render(<Gestion sesion={SESION} />);
    const formulario = await formularioDePrestamo();
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.prestarEquipo");
    expect(formulario.querySelector<HTMLSelectElement>('select[name="id"]')?.value).toBe("e2");
    expect(within(formulario).getByLabelText("Persona").getAttribute("name")).toBe("persona");
    expect(within(formulario).getByLabelText("Fecha de devolución").getAttribute("name")).toBe("devolucion");
  });

  it("sin equipos disponibles no enseña el formulario de préstamo", async () => {
    simularApi(() => [RESERVADO]);
    render(<Gestion sesion={SESION} />);
    expect(await screen.findByText("No hay equipos disponibles para prestar.")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Prestar un equipo" })).toBeNull();
  });

  it.each([
    { status: 409, mensaje: "El equipo no está disponible" },
    { status: 400, mensaje: "Faltan la persona o la fecha de devolución" },
    { status: 400, mensaje: "La fecha de devolución no es válida" },
    { status: 404, mensaje: "No existe el equipo" },
  ])("si la API responde $status, enseña tal cual «$mensaje»", async ({ status, mensaje }) => {
    simularApi(
      () => [DISPONIBLE],
      () => respuesta({ error: mensaje }, status),
    );
    render(<Gestion sesion={SESION} />);
    await prestar("ana.perez@empresa.com", "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });
});

describe("pantalla Gestión de préstamos: apuntar la devolución (HU-PRE-04)", () => {
  const formularioDeDevolucion = () => screen.findByRole("form", { name: "Apuntar una devolución" });
  const DEVUELTO = { id: "e1", nombre: "Portátil 07", estado: "disponible" };

  it("apunta la devolución del equipo prestado con el token de la sesión y lo enseña disponible sin persona ni devolución", async () => {
    let lista: unknown[] = [DISPONIBLE, PRESTADO];
    const fetch = simularApi(
      () => lista,
      () => {
        lista = [DISPONIBLE, DEVUELTO];
        return respuesta(DEVUELTO);
      },
    );
    render(<Gestion sesion={SESION} />);
    fireEvent.submit(await formularioDeDevolucion());
    const aviso = await screen.findByRole("status");
    expect(aviso.textContent).toContain("Portátil 07");
    expect(aviso.textContent).toContain("disponible");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/devolucion", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
    expect(await screen.findByText("No hay equipos prestados para devolver.")).toBeTruthy();
    const tabla = await tablaDeEquipos();
    const fila = (await within(tabla).findByText("Portátil 07")).closest("[role=row]");
    expect(fila?.textContent).toContain("disponible");
    expect(fila?.textContent).not.toContain("ana.perez@empresa.com");
    expect(fila?.textContent).not.toContain("2099-11-20");
  });

  it("solo ofrece para devolver los equipos prestados y devuelve el que elige IT", async () => {
    const otro = { id: "e3", nombre: "Proyector 01", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-12-01" };
    const reservado = { ...RESERVADO, id: "e5", nombre: "Ratón 05" };
    const fetch = simularApi(
      () => [DISPONIBLE, reservado, PRESTADO, otro],
      () => respuesta({ id: "e3", nombre: "Proyector 01", estado: "disponible" }),
    );
    render(<Gestion sesion={SESION} />);
    const formulario = await formularioDeDevolucion();
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    expect([...(selector?.options ?? [])].map((o) => o.value).filter(Boolean)).toEqual(["e1", "e3"]);
    if (selector) fireEvent.change(selector, { target: { value: "e3" } });
    fireEvent.submit(await formularioDeDevolucion());
    expect(await screen.findByRole("status")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e3/devolucion", expect.objectContaining({ method: "POST" }));
  });

  it("lleva las marcas del contrato de pantallas: el formulario de la devolución y el equipo", async () => {
    simularApi(() => [PRESTADO]);
    render(<Gestion sesion={SESION} />);
    const formulario = await formularioDeDevolucion();
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.registrarDevolucion");
    expect(formulario.querySelector<HTMLSelectElement>('select[name="id"]')?.value).toBe("e1");
  });

  it("sin equipos prestados no enseña el formulario de devolución", async () => {
    simularApi(() => [DISPONIBLE, RESERVADO]);
    render(<Gestion sesion={SESION} />);
    expect(await screen.findByText("No hay equipos prestados para devolver.")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Apuntar una devolución" })).toBeNull();
  });

  it.each([
    { status: 409, mensaje: "El equipo no está prestado" },
    { status: 404, mensaje: "No existe el equipo" },
    { status: 403, mensaje: "Solo IT puede hacer esto." },
  ])("si la API responde $status, enseña tal cual «$mensaje»", async ({ status, mensaje }) => {
    simularApi(
      () => [PRESTADO],
      () => respuesta({ error: mensaje }, status),
    );
    render(<Gestion sesion={SESION} />);
    fireEvent.submit(await formularioDeDevolucion());
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });

  it("enseña los préstamos vencidos de la API con su marca, pedidos con el token de la sesión", async () => {
    const VENCIDO = { id: "e1", nombre: "Portátil 07", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" };
    const fetch = simularApi(
      () => [{ ...PRESTADO, devolucion: "2020-11-20" }],
      undefined,
      () => respuesta([VENCIDO]),
    );
    render(<Gestion sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    const fila = (await within(tabla).findByText("2020-11-20")).closest("[role=row]");
    expect(fila?.textContent).toContain("Portátil 07");
    expect(fila?.textContent).toContain("ana.perez@empresa.com");
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("al apuntar la devolución de un vencido, deja de enseñarlo entre los vencidos", async () => {
    const VENCIDO = { id: "e1", nombre: "Portátil 07", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" };
    let equipos: unknown[] = [{ ...PRESTADO, devolucion: "2020-11-20" }];
    let vencidos: unknown[] = [VENCIDO];
    simularApi(
      () => equipos,
      () => {
        equipos = [DEVUELTO];
        vencidos = [];
        return respuesta(DEVUELTO);
      },
      () => respuesta(vencidos),
    );
    render(<Gestion sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(tabla).findByText("2020-11-20")).toBeTruthy();
    fireEvent.submit(await formularioDeDevolucion());
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
  });

  it("si los vencidos fallan, enseña tal cual el mensaje de la API", async () => {
    simularApi(
      () => [PRESTADO],
      undefined,
      () => respuesta({ error: "Solo IT puede hacer esto." }, 403),
    );
    render(<Gestion sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });
});

describe("pantallas del contexto prestamos: gestión", () => {
  it("la pantalla de gestión es solo de IT: la ve quien puede pedir los vencidos", async () => {
    const gestion = pantallas.find((p) => p.id === "prestamos-gestion");
    expect(gestion?.Componente).toBe(Gestion);
    const fetch = vi.fn(() => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    vi.stubGlobal("fetch", fetch);
    expect(await gestion?.visible?.(SESION)).toBe(false);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", expect.objectContaining({ method: "GET" }));
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(respuesta([]))));
    expect(await gestion?.visible?.(SESION)).toBe(true);
  });
});
