import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Mostrador } from "./Mostrador.js";
import { pantallas } from "./index.js";

const SESION_IT: Sesion = { token: "token-de-it", persona: { email: "IT@Empresa.com", nombre: "IT" } };
const SESION_ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const EQUIPOS = [
  { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
  { id: "pro-02", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" },
  { id: "mon-03", nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
];
const VENCIDOS = [{ id: "pro-02", nombre: "Proyector 02", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" }];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Mostrador de IT", () => {
  it("con el token de la sesión pide los vencidos y los equipos, y enseña cada equipo con su estado, marcando los vencidos", async () => {
    const fetch = vi.fn((ruta: string) => Promise.resolve(respuesta(ruta === "/api/prestamos/vencidos" ? VENCIDOS : EQUIPOS)));
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION_IT} />);
    // La tabla del kit puede aparecer antes que sus filas: se espera a la primera.
    await screen.findByRole("rowheader", { name: "Portátil 07" });
    const tabla = screen.getByRole("grid", { name: "Equipos del mostrador" });
    expect(tabla.textContent).toContain("Portátil 07");
    expect(tabla.textContent).toContain("disponible");
    expect(tabla.textContent).toContain("prestado (vencido)");
    expect(tabla.textContent).toContain("luis.gomez@empresa.com");
    expect(tabla.textContent).toContain("2020-11-20");
    expect(tabla.textContent).toContain("Monitor 03");
    expect(tabla.textContent).toContain("2099-11-20");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("a quien no es de IT le enseña «Solo IT puede hacer esto.» tal cual y no le enseña los equipos", async () => {
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(ruta === "/api/prestamos/vencidos" ? respuesta({ error: "Solo IT puede hacer esto." }, 403) : respuesta(EQUIPOS)),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION_ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("grid")).toBeNull();
    expect(fetch).not.toHaveBeenCalledWith("/api/equipos", expect.anything());
  });

  it("sin sesión válida enseña «Inicia sesión con Google.» tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Mostrador sesion={SESION_ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

const PORTATIL_RESERVADO = { id: "pc-07", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };

/** Un fetch que da los vencidos y los equipos a los GET y la respuesta indicada al POST de la entrega. */
function apiConEntrega(cuerpo: unknown, status: number) {
  return vi.fn((ruta: string, opciones: { method: string }) => {
    if (opciones.method === "POST") return Promise.resolve(respuesta(cuerpo, status));
    return Promise.resolve(respuesta(ruta === "/api/prestamos/vencidos" ? [] : [PORTATIL_RESERVADO]));
  });
}

async function entregar() {
  const formulario = await screen.findByRole("form", { name: "Entregar un equipo reservado" });
  fireEvent.submit(formulario);
}

describe("entregar un equipo reservado (HU-PRE-02)", () => {
  it("entrega el «Portátil 07» con el token de la sesión y lo enseña prestado a ana.perez@empresa.com hasta el 2099-11-20", async () => {
    const fetch = apiConEntrega({ ...PORTATIL_RESERVADO, estado: "prestado" }, 200);
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION_IT} />);
    await entregar();
    const aviso = await screen.findByRole("status");
    expect(aviso.textContent).toBe("«Portátil 07» entregado a ana.perez@empresa.com hasta el 2099-11-20.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/entrega", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
    const tabla = screen.getByRole("grid", { name: "Equipos del mostrador" });
    expect(tabla.textContent).toContain("prestado");
    expect(tabla.textContent).not.toContain("reservado");
    // Ya no queda ningún equipo reservado que entregar.
    expect(screen.queryByRole("form", { name: "Entregar un equipo reservado" })).toBeNull();
  });

  it("si la API responde 409 enseña «El equipo no está reservado» tal cual", async () => {
    vi.stubGlobal("fetch", apiConEntrega({ error: "El equipo no está reservado" }, 409));
    render(<Mostrador sesion={SESION_IT} />);
    await entregar();
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está reservado");
  });

  it("sin equipos reservados no enseña el formulario de entrega", async () => {
    vi.stubGlobal("fetch", vi.fn((ruta: string) => Promise.resolve(respuesta(ruta === "/api/prestamos/vencidos" ? VENCIDOS : EQUIPOS))));
    render(<Mostrador sesion={SESION_IT} />);
    await screen.findByRole("rowheader", { name: "Portátil 07" });
    expect(screen.queryByRole("form", { name: "Entregar un equipo reservado" })).toBeNull();
  });
});

const MONITOR_DISPONIBLE = { id: "mon-03", nombre: "Monitor 03", estado: "disponible" };

/**
 * Un fetch que da los equipos (solo el «Monitor 03» disponible) a GET /api/equipos, los vencidos indicados a
 * GET /api/prestamos/vencidos (antes y después de prestar) y la respuesta indicada al POST del préstamo.
 */
function apiConPrestamo(cuerpo: unknown, status: number, vencidosDespues: unknown[] = []) {
  let prestado = false;
  return vi.fn((ruta: string, opciones: { method: string }) => {
    if (opciones.method === "POST") {
      prestado = status === 201;
      return Promise.resolve(respuesta(cuerpo, status));
    }
    if (ruta === "/api/prestamos/vencidos") return Promise.resolve(respuesta(prestado ? vencidosDespues : []));
    return Promise.resolve(respuesta([MONITOR_DISPONIBLE]));
  });
}

async function prestar(persona: string, devolucion: string) {
  await screen.findByRole("form", { name: "Prestar un equipo en el mostrador" });
  fireEvent.change(screen.getByLabelText("Persona"), { target: { value: persona } });
  fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: devolucion } });
  fireEvent.submit(screen.getByRole("form", { name: "Prestar un equipo en el mostrador" }));
}

describe("prestar un equipo en el mostrador (HU-PRE-03)", () => {
  it("presta el «Monitor 03» a ana.perez@empresa.com hasta el 2099-11-20 con el token de la sesión y lo enseña prestado", async () => {
    const fetch = apiConPrestamo({ ...MONITOR_DISPONIBLE, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, 201);
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION_IT} />);
    await prestar("ana.perez@empresa.com", "2099-11-20");
    const aviso = await screen.findByRole("status");
    expect(aviso.textContent).toBe("«Monitor 03» prestado a ana.perez@empresa.com hasta el 2099-11-20.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/mon-03/prestamo", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }),
    });
    const tabla = screen.getByRole("grid", { name: "Equipos del mostrador" });
    expect(tabla.textContent).toContain("prestado");
    expect(tabla.textContent).toContain("ana.perez@empresa.com");
    expect(tabla.textContent).not.toContain("disponible");
    // Ya no queda ningún equipo disponible que prestar.
    expect(screen.queryByRole("form", { name: "Prestar un equipo en el mostrador" })).toBeNull();
  });

  it("un préstamo con la devolución ya pasada aparece marcado como vencido", async () => {
    const prestado = { ...MONITOR_DISPONIBLE, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" };
    vi.stubGlobal("fetch", apiConPrestamo(prestado, 201, [{ id: "mon-03", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" }]));
    render(<Mostrador sesion={SESION_IT} />);
    await prestar("ana.perez@empresa.com", "2020-11-20");
    await screen.findByText("prestado (vencido)");
  });

  it("si la API responde 400 enseña «Faltan la persona o la fecha de devolución» tal cual", async () => {
    vi.stubGlobal("fetch", apiConPrestamo({ error: "Faltan la persona o la fecha de devolución" }, 400));
    render(<Mostrador sesion={SESION_IT} />);
    await prestar("", "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("Faltan la persona o la fecha de devolución");
  });

  it("si la API responde 400 por la fecha enseña «La fecha de devolución no es válida» tal cual", async () => {
    vi.stubGlobal("fetch", apiConPrestamo({ error: "La fecha de devolución no es válida" }, 400));
    render(<Mostrador sesion={SESION_IT} />);
    await prestar("ana.perez@empresa.com", "2026-02-30");
    expect((await screen.findByRole("alert")).textContent).toBe("La fecha de devolución no es válida");
  });

  it("si la API responde 409 enseña «El equipo no está disponible» tal cual", async () => {
    vi.stubGlobal("fetch", apiConPrestamo({ error: "El equipo no está disponible" }, 409));
    render(<Mostrador sesion={SESION_IT} />);
    await prestar("ana.perez@empresa.com", "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está disponible");
  });

  it("si la API responde 404 enseña «No existe el equipo» tal cual", async () => {
    vi.stubGlobal("fetch", apiConPrestamo({ error: "No existe el equipo" }, 404));
    render(<Mostrador sesion={SESION_IT} />);
    await prestar("ana.perez@empresa.com", "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
  });

  it("sin equipos disponibles no enseña el formulario de préstamo", async () => {
    vi.stubGlobal("fetch", apiConEntrega({}, 200));
    render(<Mostrador sesion={SESION_IT} />);
    await screen.findByRole("form", { name: "Entregar un equipo reservado" });
    expect(screen.queryByRole("form", { name: "Prestar un equipo en el mostrador" })).toBeNull();
  });
});

const MONITOR_PRESTADO = { id: "mon-03", nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };

/** Un fetch que da los equipos (solo el «Monitor 03» prestado) y ningún vencido a los GET, y la respuesta indicada al POST. */
function apiConDevolucion(cuerpo: unknown, status: number) {
  return vi.fn((ruta: string, opciones: { method: string }) => {
    if (opciones.method === "POST") return Promise.resolve(respuesta(cuerpo, status));
    return Promise.resolve(respuesta(ruta === "/api/prestamos/vencidos" ? [] : [MONITOR_PRESTADO]));
  });
}

async function devolver() {
  fireEvent.submit(await screen.findByRole("form", { name: "Apuntar la devolución de un equipo prestado" }));
}

describe("apuntar la devolución de un equipo (HU-PRE-04)", () => {
  it("apunta la devolución del «Monitor 03» con el token de la sesión y lo enseña disponible, sin persona ni devolución", async () => {
    const fetch = apiConDevolucion({ id: "mon-03", nombre: "Monitor 03", estado: "disponible" }, 200);
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SESION_IT} />);
    await devolver();
    const aviso = await screen.findByRole("status");
    expect(aviso.textContent).toBe("«Monitor 03» devuelto: vuelve a estar disponible.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/mon-03/devolucion", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
    const tabla = screen.getByRole("grid", { name: "Equipos del mostrador" });
    expect(tabla.textContent).toContain("disponible");
    expect(tabla.textContent).not.toContain("prestado");
    expect(tabla.textContent).not.toContain("ana.perez@empresa.com");
    expect(tabla.textContent).not.toContain("2099-11-20");
    // Ya no queda ningún equipo prestado que devolver; ahora se puede prestar.
    expect(screen.queryByRole("form", { name: "Apuntar la devolución de un equipo prestado" })).toBeNull();
    expect(screen.getByRole("form", { name: "Prestar un equipo en el mostrador" })).toBeTruthy();
  });

  it("si la API responde 409 enseña «El equipo no está prestado» tal cual", async () => {
    vi.stubGlobal("fetch", apiConDevolucion({ error: "El equipo no está prestado" }, 409));
    render(<Mostrador sesion={SESION_IT} />);
    await devolver();
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está prestado");
  });

  it("si la API responde 403 enseña «Solo IT puede hacer esto.» tal cual", async () => {
    vi.stubGlobal("fetch", apiConDevolucion({ error: "Solo IT puede hacer esto." }, 403));
    render(<Mostrador sesion={SESION_IT} />);
    await devolver();
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  it("sin equipos prestados no enseña el formulario de devolución", async () => {
    vi.stubGlobal("fetch", apiConEntrega({}, 200));
    render(<Mostrador sesion={SESION_IT} />);
    await screen.findByRole("form", { name: "Entregar un equipo reservado" });
    expect(screen.queryByRole("form", { name: "Apuntar la devolución de un equipo prestado" })).toBeNull();
  });
});

describe("pantalla del mostrador en el menú", () => {
  const mostrador = pantallas.find((p) => p.id === "prestamos-mostrador");

  it("la ve IT: GET /api/prestamos/vencidos responde bien", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(mostrador?.titulo).toBe("Mostrador de IT");
    expect(await mostrador?.visible?.(SESION_IT)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("no la ve quien recibe 403 de GET /api/prestamos/vencidos", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    expect(await mostrador?.visible?.(SESION_ANA)).toBe(false);
  });
});
