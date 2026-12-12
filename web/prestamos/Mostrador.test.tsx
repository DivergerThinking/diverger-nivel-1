import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Mostrador } from "./Mostrador.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-inventario", persona: { email: "inventario@empresa.com", nombre: "Inventario" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La API simulada: cada ruta responde con lo suyo; la entrega, con `entrega`. */
function apiFalsa({
  equipos = () => respuesta([]),
  vencidos = () => respuesta([]),
  entrega = () => respuesta({}),
}: { equipos?: () => Response; vencidos?: () => Response; entrega?: () => Response } = {}) {
  return vi.fn<(ruta: string, opciones?: RequestInit) => Promise<Response>>((ruta) => {
    if (ruta === "/api/equipos") return Promise.resolve(equipos());
    if (ruta === "/api/prestamos/vencidos") return Promise.resolve(vencidos());
    return Promise.resolve(entrega());
  });
}

const tablaDeEquipos = async () => within(await screen.findByRole("grid", { name: "Equipos del mostrador" }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Mostrador de IT", () => {
  it("enseña los préstamos vencidos, pedidos con el token de la sesión", async () => {
    const vencidos = [{ id: "eq-2", nombre: "Proyector 02", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" }];
    const fetch = apiFalsa({ vencidos: () => respuesta(vencidos) });
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION} />);
    const filas = within(await screen.findByRole("grid", { name: "Préstamos vencidos" }));
    expect(filas.getByText("Proyector 02")).toBeTruthy();
    expect(filas.getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(filas.getByText("2020-11-20")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-inventario" } });
  });

  it("lleva la marca de la operación, también con la lista vacía", async () => {
    vi.stubGlobal("fetch", apiFalsa());
    const { container } = render(<Mostrador sesion={SESION} />);
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
    expect(container.querySelector('[data-operacion="prestamos.listarVencidos"]')).toBeTruthy();
  });

  it("a una cuenta que no es de IT le enseña el 403 de la API tal cual", async () => {
    vi.stubGlobal("fetch", apiFalsa({ vencidos: () => respuesta({ error: "Solo IT puede hacer esto." }, 403) }));
    render(<Mostrador sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByText("No hay préstamos vencidos.")).toBeNull();
  });
});

describe("entregar un equipo reservado en el Mostrador de IT (HU-PRE-02)", () => {
  const EQUIPOS = [
    { id: "eq-1", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    { id: "eq-2", nombre: "Proyector 02", estado: "disponible" },
    { id: "eq-3", nombre: "Monitor 03", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-12-01" },
  ];

  const entregar = () => {
    fireEvent.submit(screen.getByRole("form", { name: "Entregar un equipo" }));
  };

  it("enseña los equipos con su estado, persona y devolución, pedidos con el token de la sesión", async () => {
    const fetch = apiFalsa({ equipos: () => respuesta(EQUIPOS) });
    vi.stubGlobal("fetch", fetch);
    const { container } = render(<Mostrador sesion={SESION} />);
    const filas = (await tablaDeEquipos()).getAllByRole("row");
    expect(filas.find((f) => f.textContent.includes("Portátil 07"))?.textContent).toBe("Portátil 07reservadoana.perez@empresa.com2099-11-20");
    expect(filas.find((f) => f.textContent.includes("Proyector 02"))?.textContent).toBe("Proyector 02disponible");
    expect(container.querySelector('[data-operacion="prestamos.listarEquipos"]')).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-inventario" } });
  });

  it("lleva las marcas del contrato de pantallas: la operación en el formulario y el id del equipo", async () => {
    vi.stubGlobal("fetch", apiFalsa({ equipos: () => respuesta(EQUIPOS) }));
    const { container } = render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    expect(screen.getByRole("form", { name: "Entregar un equipo" }).getAttribute("data-operacion")).toBe("prestamos.entregarEquipo");
    expect(container.querySelector('select[name="id"]')).toBeTruthy();
  });

  it("solo deja elegir los equipos reservados", async () => {
    vi.stubGlobal("fetch", apiFalsa({ equipos: () => respuesta(EQUIPOS) }));
    const { container } = render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    const opciones = [...container.querySelectorAll<HTMLOptionElement>('[data-operacion="prestamos.entregarEquipo"] select[name="id"] option')]
      .map((o) => o.value)
      .filter(Boolean);
    expect(opciones).toEqual(["eq-1", "eq-3"]);
  });

  it("entrega el equipo elegido con el token de la sesión y enseña que queda prestado", async () => {
    const prestado = { id: "eq-1", nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
    const fetch = apiFalsa({ equipos: () => respuesta(EQUIPOS), entrega: () => respuesta(prestado) });
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    entregar();
    expect((await screen.findByRole("status")).textContent).toBe("Portátil 07 prestado a ana.perez@empresa.com hasta el 2099-11-20.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/entrega", { method: "POST", headers: { authorization: "Bearer token-de-inventario" } });
    // Después vuelve a leer los equipos para enseñar el prestado.
    expect(fetch.mock.calls.filter(([ruta]) => ruta === "/api/equipos")).toHaveLength(2);
  });

  it("entrega otro equipo reservado si la persona lo elige", async () => {
    const fetch = apiFalsa({ equipos: () => respuesta(EQUIPOS), entrega: () => respuesta({ ...EQUIPOS[2], estado: "prestado" }) });
    vi.stubGlobal("fetch", fetch);
    const { container } = render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    const selector = container.querySelector<HTMLSelectElement>('select[name="id"]');
    if (!selector) throw new Error("Falta el selector de equipo");
    fireEvent.change(selector, { target: { value: "eq-3" } });
    entregar();
    expect(await screen.findByRole("status")).toBeTruthy();
    expect(fetch.mock.calls.some(([ruta, opciones]) => ruta === "/api/equipos/eq-3/entrega" && opciones?.method === "POST")).toBe(true);
  });

  it.each([
    ["El equipo no está reservado", 409],
    ["No existe el equipo", 404],
    ["Solo IT puede hacer esto.", 403],
  ])("enseña el error de la entrega tal cual: %s", async (mensaje, status) => {
    vi.stubGlobal("fetch", apiFalsa({ equipos: () => respuesta(EQUIPOS), entrega: () => respuesta({ error: mensaje }, status) }));
    render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    entregar();
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });

  it("sin equipos reservados no deja entregar", async () => {
    vi.stubGlobal("fetch", apiFalsa({ equipos: () => respuesta([EQUIPOS[1]]) }));
    render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    expect(screen.getByRole("button", { name: "Entregar" }).hasAttribute("disabled")).toBe(true);
  });
});

describe("prestar un equipo disponible en el Mostrador de IT (HU-PRE-03)", () => {
  const EQUIPOS = [
    { id: "eq-1", nombre: "Portátil 07", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    { id: "eq-2", nombre: "Proyector 02", estado: "disponible" },
    { id: "eq-4", nombre: "Tableta 01", estado: "disponible" },
  ];

  /** La API simulada con la ruta del préstamo en el mostrador; las demás, como en apiFalsa. */
  function apiConPrestamo(prestamo: () => Response, equipos = () => respuesta(EQUIPOS)) {
    return vi.fn<(ruta: string, opciones?: RequestInit) => Promise<Response>>((ruta) => {
      if (ruta === "/api/equipos") return Promise.resolve(equipos());
      if (ruta === "/api/prestamos/vencidos") return Promise.resolve(respuesta([]));
      if (ruta.endsWith("/prestamo")) return Promise.resolve(prestamo());
      return Promise.resolve(respuesta({}));
    });
  }

  const formulario = () => within(screen.getByRole("form", { name: "Prestar un equipo" }));
  const rellenar = (persona: string, devolucion: string) => {
    fireEvent.change(formulario().getByLabelText("Persona"), { target: { value: persona } });
    fireEvent.change(formulario().getByLabelText("Fecha de devolución"), { target: { value: devolucion } });
  };
  const prestar = () => {
    fireEvent.submit(screen.getByRole("form", { name: "Prestar un equipo" }));
  };

  it("lleva las marcas del contrato de pantallas: la operación en el formulario y los campos del contrato", async () => {
    vi.stubGlobal("fetch", apiConPrestamo(() => respuesta({})));
    const { container } = render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    const form = container.querySelector('[data-operacion="prestamos.prestarEquipo"]');
    expect(form).toBe(screen.getByRole("form", { name: "Prestar un equipo" }));
    expect(form?.querySelector('select[name="id"]')).toBeTruthy();
    expect(form?.querySelector('input[name="persona"]')).toBeTruthy();
    expect(form?.querySelector('input[name="devolucion"]')).toBeTruthy();
  });

  it("solo deja elegir los equipos disponibles", async () => {
    vi.stubGlobal("fetch", apiConPrestamo(() => respuesta({})));
    const { container } = render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    const opciones = [...container.querySelectorAll<HTMLOptionElement>('[data-operacion="prestamos.prestarEquipo"] select[name="id"] option')]
      .map((o) => o.value)
      .filter(Boolean);
    expect(opciones).toEqual(["eq-2", "eq-4"]);
  });

  it("presta el equipo elegido a la persona con la devolución y el token de la sesión, y enseña que queda prestado", async () => {
    const prestado = { id: "eq-2", nombre: "Proyector 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
    const fetch = apiConPrestamo(() => respuesta(prestado, 201));
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    rellenar("ana.perez@empresa.com", "2099-11-20");
    prestar();
    expect((await screen.findByRole("status")).textContent).toBe("Proyector 02 prestado a ana.perez@empresa.com hasta el 2099-11-20.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-2/prestamo", {
      method: "POST",
      headers: { authorization: "Bearer token-de-inventario", "content-type": "application/json" },
      body: JSON.stringify({ persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }),
    });
    // Después vuelve a leer los equipos para enseñar el prestado.
    expect(fetch.mock.calls.filter(([ruta]) => ruta === "/api/equipos")).toHaveLength(2);
  });

  it("presta otro equipo disponible si la persona lo elige", async () => {
    const fetch = apiConPrestamo(() => respuesta({ ...EQUIPOS[2], estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, 201));
    vi.stubGlobal("fetch", fetch);
    const { container } = render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    const selector = container.querySelector<HTMLSelectElement>('[data-operacion="prestamos.prestarEquipo"] select[name="id"]');
    if (!selector) throw new Error("Falta el selector de equipo disponible");
    fireEvent.change(selector, { target: { value: "eq-4" } });
    rellenar("ana.perez@empresa.com", "2099-11-20");
    prestar();
    expect(await screen.findByRole("status")).toBeTruthy();
    expect(fetch.mock.calls.some(([ruta, opciones]) => ruta === "/api/equipos/eq-4/prestamo" && opciones?.method === "POST")).toBe(true);
  });

  it.each([
    ["Faltan la persona o la fecha de devolución", 400],
    ["La fecha de devolución no es válida", 400],
    ["El equipo no está disponible", 409],
    ["No existe el equipo", 404],
    ["Solo IT puede hacer esto.", 403],
  ])("enseña el error del préstamo tal cual: %s", async (mensaje, status) => {
    vi.stubGlobal("fetch", apiConPrestamo(() => respuesta({ error: mensaje }, status)));
    render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    prestar();
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });

  it("sin equipos disponibles no deja prestar", async () => {
    vi.stubGlobal("fetch", apiConPrestamo(() => respuesta({}), () => respuesta([EQUIPOS[0]])));
    render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    expect(screen.getByRole("button", { name: "Prestar" }).hasAttribute("disabled")).toBe(true);
  });
});

describe("apuntar la devolución de un equipo prestado en el Mostrador de IT (HU-PRE-04)", () => {
  const EQUIPOS = [
    { id: "eq-1", nombre: "Portátil 07", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    { id: "eq-2", nombre: "Proyector 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    { id: "eq-4", nombre: "Tableta 01", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-12-01" },
    { id: "eq-5", nombre: "Monitor 03", estado: "disponible" },
  ];

  /** La API simulada con la ruta de la devolución; las demás, como en apiFalsa. */
  function apiConDevolucion(devolucion: () => Response, equipos = () => respuesta(EQUIPOS)) {
    return vi.fn<(ruta: string, opciones?: RequestInit) => Promise<Response>>((ruta) => {
      if (ruta === "/api/equipos") return Promise.resolve(equipos());
      if (ruta === "/api/prestamos/vencidos") return Promise.resolve(respuesta([]));
      if (ruta.endsWith("/devolucion")) return Promise.resolve(devolucion());
      return Promise.resolve(respuesta({}));
    });
  }

  const devolver = () => {
    fireEvent.submit(screen.getByRole("form", { name: "Apuntar una devolución" }));
  };

  it("lleva las marcas del contrato de pantallas: la operación en el formulario y el id del equipo", async () => {
    vi.stubGlobal("fetch", apiConDevolucion(() => respuesta({})));
    const { container } = render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    const form = container.querySelector('[data-operacion="prestamos.registrarDevolucion"]');
    expect(form).toBe(screen.getByRole("form", { name: "Apuntar una devolución" }));
    expect(form?.querySelector('select[name="id"]')).toBeTruthy();
  });

  it("solo deja elegir los equipos prestados", async () => {
    vi.stubGlobal("fetch", apiConDevolucion(() => respuesta({})));
    const { container } = render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    const opciones = [...container.querySelectorAll<HTMLOptionElement>('[data-operacion="prestamos.registrarDevolucion"] select[name="id"] option')]
      .map((o) => o.value)
      .filter(Boolean);
    expect(opciones).toEqual(["eq-2", "eq-4"]);
  });

  it("apunta la devolución del equipo elegido con el token de la sesión y enseña que vuelve a estar disponible", async () => {
    const fetch = apiConDevolucion(() => respuesta({ id: "eq-2", nombre: "Proyector 02", estado: "disponible" }));
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    devolver();
    expect((await screen.findByRole("status")).textContent).toBe("Proyector 02 devuelto: vuelve a estar disponible.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-2/devolucion", { method: "POST", headers: { authorization: "Bearer token-de-inventario" } });
    // Después vuelve a leer los equipos para enseñar el disponible.
    expect(fetch.mock.calls.filter(([ruta]) => ruta === "/api/equipos")).toHaveLength(2);
  });

  it("apunta la devolución de otro equipo prestado si la persona lo elige", async () => {
    const fetch = apiConDevolucion(() => respuesta({ id: "eq-4", nombre: "Tableta 01", estado: "disponible" }));
    vi.stubGlobal("fetch", fetch);
    const { container } = render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    const selector = container.querySelector<HTMLSelectElement>('[data-operacion="prestamos.registrarDevolucion"] select[name="id"]');
    if (!selector) throw new Error("Falta el selector de equipo prestado");
    fireEvent.change(selector, { target: { value: "eq-4" } });
    devolver();
    expect(await screen.findByRole("status")).toBeTruthy();
    expect(fetch.mock.calls.some(([ruta, opciones]) => ruta === "/api/equipos/eq-4/devolucion" && opciones?.method === "POST")).toBe(true);
  });

  it.each([
    ["El equipo no está prestado", 409],
    ["No existe el equipo", 404],
    ["Solo IT puede hacer esto.", 403],
  ])("enseña el error de la devolución tal cual: %s", async (mensaje, status) => {
    vi.stubGlobal("fetch", apiConDevolucion(() => respuesta({ error: mensaje }, status)));
    render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    devolver();
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });

  it("sin equipos prestados no deja apuntar devoluciones", async () => {
    vi.stubGlobal("fetch", apiConDevolucion(() => respuesta({}), () => respuesta([EQUIPOS[0], EQUIPOS[3]])));
    render(<Mostrador sesion={SESION} />);
    await tablaDeEquipos();
    expect(screen.getByRole("button", { name: "Apuntar devolución" }).hasAttribute("disabled")).toBe(true);
  });
});

describe("pantalla del mostrador en el contexto prestamos", () => {
  const mostrador = pantallas.find((p) => p.id === "prestamos-mostrador");

  it("la ve quien puede ver los vencidos (IT)", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(mostrador?.Componente).toBe(Mostrador);
    expect(await mostrador?.visible?.(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-inventario" } });
  });

  it("no la ve una cuenta que no es de IT (403)", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await mostrador?.visible?.(SESION)).toBe(false);
  });
});
