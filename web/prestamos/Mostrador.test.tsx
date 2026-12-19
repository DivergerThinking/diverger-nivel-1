import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Mostrador } from "./Mostrador.js";
import { pantallas } from "./index.js";

const SOPORTE: Sesion = { token: "token-de-soporte", persona: { email: "soporte@empresa.com", nombre: "Soporte" } };
const ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const EQUIPOS = [
  { id: "eq-1", nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" },
  { id: "eq-2", nombre: "Portátil 07", estado: "disponible" },
];
const VENCIDOS = [{ id: "eq-1", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" }];

/** Responde a cada ruta con su cuerpo y su código. */
function api(rutas: Record<string, { cuerpo: unknown; status?: number }>) {
  return vi.fn((ruta: string) => {
    const r = rutas[ruta];
    return Promise.resolve(r ? respuesta(r.cuerpo, r.status) : respuesta({ error: "No existe" }, 404));
  });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Mostrador de IT (HU-ACC-02)", () => {
  it("el técnico ve los préstamos vencidos de GET /api/prestamos/vencidos, pedidos con el token de su sesión", async () => {
    const fetch = api({ "/api/equipos": { cuerpo: EQUIPOS }, "/api/prestamos/vencidos": { cuerpo: VENCIDOS } });
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SOPORTE} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(tabla).findByText("Monitor 03")).toBeTruthy();
    expect(within(tabla).getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2020-11-20")).toBeTruthy();
    expect(within(tabla).queryByText("Portátil 07")).toBeNull();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-soporte" } });
  });

  it("enseña los equipos con su nombre, estado, persona y devolución", async () => {
    vi.stubGlobal("fetch", api({ "/api/equipos": { cuerpo: EQUIPOS }, "/api/prestamos/vencidos": { cuerpo: [] } }));
    render(<Mostrador sesion={SOPORTE} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("disponible")).toBeTruthy();
    expect(within(tabla).getByText("prestado")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("sin préstamos vencidos lo dice, con la marca de su operación", async () => {
    vi.stubGlobal("fetch", api({ "/api/equipos": { cuerpo: EQUIPOS }, "/api/prestamos/vencidos": { cuerpo: [] } }));
    render(<Mostrador sesion={SOPORTE} />);
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("a quien no es de IT le enseña tal cual el 403 de la API «Solo IT puede hacer esto.» y ningún vencido", async () => {
    vi.stubGlobal("fetch", api({
      "/api/equipos": { cuerpo: EQUIPOS },
      "/api/prestamos/vencidos": { cuerpo: { error: "Solo IT puede hacer esto." }, status: 403 },
    }));
    render(<Mostrador sesion={ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("grid", { name: "Préstamos vencidos" })).toBeNull();
  });
});

describe("entregar un equipo reservado en el Mostrador de IT (HU-PRE-02)", () => {
  const RESERVADO = { id: "eq-3", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
  const CON_RESERVA = [
    { id: "eq-1", nombre: "Monitor 03", estado: "disponible" },
    { id: "eq-2", nombre: "Proyector 01", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-12-01" },
    RESERVADO,
  ];

  function apiConEntrega(entrega: { cuerpo: unknown; status?: number }) {
    return api({
      "/api/equipos": { cuerpo: CON_RESERVA },
      "/api/prestamos/vencidos": { cuerpo: [] },
      "/api/equipos/eq-3/entrega": entrega,
    });
  }

  async function entregar() {
    const formulario = await screen.findByRole("form", { name: "Entregar un equipo" });
    fireEvent.submit(formulario);
  }

  it("el técnico entrega «Portátil 07» con el token de su sesión y queda prestado a ana.perez@empresa.com hasta el 2099-11-20", async () => {
    const prestado = { ...RESERVADO, estado: "prestado" };
    const fetch = apiConEntrega({ cuerpo: prestado });
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SOPORTE} />);
    await entregar();
    expect((await screen.findByRole("status")).textContent).toBe("«Portátil 07» queda prestado a ana.perez@empresa.com hasta el 2099-11-20.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-3/entrega", { method: "POST", headers: { authorization: "Bearer token-de-soporte" } });
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findAllByText("prestado")).toHaveLength(2);
    expect(within(tabla).queryByText("reservado")).toBeNull();
  });

  it("lleva las marcas del contrato de pantallas y solo ofrece los equipos reservados", async () => {
    vi.stubGlobal("fetch", apiConEntrega({ cuerpo: {} }));
    render(<Mostrador sesion={SOPORTE} />);
    const formulario = await screen.findByRole("form", { name: "Entregar un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.entregarEquipo");
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    expect(selector?.value).toBe("eq-3");
    expect([...(selector?.options ?? [])].map((o) => o.value).filter(Boolean)).toEqual(["eq-3"]);
  });

  it("enseña tal cual el 409 de la API «El equipo no está reservado»", async () => {
    vi.stubGlobal("fetch", apiConEntrega({ cuerpo: { error: "El equipo no está reservado" }, status: 409 }));
    render(<Mostrador sesion={SOPORTE} />);
    await entregar();
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está reservado");
  });

  it("enseña tal cual el 404 de la API «No existe el equipo»", async () => {
    vi.stubGlobal("fetch", apiConEntrega({ cuerpo: { error: "No existe el equipo" }, status: 404 }));
    render(<Mostrador sesion={SOPORTE} />);
    await entregar();
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
  });

  it("enseña tal cual el 403 de la API «Solo IT puede hacer esto.» y el equipo sigue reservado", async () => {
    vi.stubGlobal("fetch", apiConEntrega({ cuerpo: { error: "Solo IT puede hacer esto." }, status: 403 }));
    render(<Mostrador sesion={SOPORTE} />);
    await entregar();
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(within(screen.getByRole("grid", { name: "Equipos" })).getByText("reservado")).toBeTruthy();
  });

  it("sin equipos reservados no ofrece entregar ninguno", async () => {
    vi.stubGlobal("fetch", api({ "/api/equipos": { cuerpo: EQUIPOS }, "/api/prestamos/vencidos": { cuerpo: [] } }));
    render(<Mostrador sesion={SOPORTE} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Entregar un equipo" })).toBeNull();
  });
});

describe("apuntar la devolución de un equipo prestado en el Mostrador de IT (HU-PRE-04)", () => {
  const PRESTADO = { id: "eq-3", nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
  const CON_PRESTAMO = [
    { id: "eq-1", nombre: "Monitor 03", estado: "disponible" },
    { id: "eq-2", nombre: "Proyector 01", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-12-01" },
    PRESTADO,
  ];

  function apiConDevolucion(devolucion: { cuerpo: unknown; status?: number }) {
    return api({
      "/api/equipos": { cuerpo: CON_PRESTAMO },
      "/api/prestamos/vencidos": { cuerpo: [] },
      "/api/equipos/eq-3/devolucion": devolucion,
    });
  }

  async function devolver() {
    const formulario = await screen.findByRole("form", { name: "Apuntar una devolución" });
    fireEvent.submit(formulario);
  }

  it("el técnico apunta la devolución de «Portátil 07» con el token de su sesión y queda disponible, sin persona ni fecha", async () => {
    const fetch = apiConDevolucion({ cuerpo: { id: "eq-3", nombre: "Portátil 07", estado: "disponible" } });
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SOPORTE} />);
    await devolver();
    expect((await screen.findByRole("status")).textContent).toBe("«Portátil 07» queda disponible.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-3/devolucion", { method: "POST", headers: { authorization: "Bearer token-de-soporte" } });
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findAllByText("disponible")).toHaveLength(2);
    expect(within(tabla).queryByText("prestado")).toBeNull();
    expect(within(tabla).queryByText("ana.perez@empresa.com")).toBeNull();
    expect(within(tabla).queryByText("2099-11-20")).toBeNull();
  });

  it("lleva las marcas del contrato de pantallas y solo ofrece los equipos prestados", async () => {
    vi.stubGlobal("fetch", apiConDevolucion({ cuerpo: {} }));
    render(<Mostrador sesion={SOPORTE} />);
    const formulario = await screen.findByRole("form", { name: "Apuntar una devolución" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.registrarDevolucion");
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    expect(selector?.value).toBe("eq-3");
    expect([...(selector?.options ?? [])].map((o) => o.value).filter(Boolean)).toEqual(["eq-3"]);
  });

  it("enseña tal cual el 409 de la API «El equipo no está prestado»", async () => {
    vi.stubGlobal("fetch", apiConDevolucion({ cuerpo: { error: "El equipo no está prestado" }, status: 409 }));
    render(<Mostrador sesion={SOPORTE} />);
    await devolver();
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está prestado");
  });

  it("enseña tal cual el 404 de la API «No existe el equipo»", async () => {
    vi.stubGlobal("fetch", apiConDevolucion({ cuerpo: { error: "No existe el equipo" }, status: 404 }));
    render(<Mostrador sesion={SOPORTE} />);
    await devolver();
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
  });

  it("enseña tal cual el 403 de la API «Solo IT puede hacer esto.» y el equipo sigue prestado", async () => {
    vi.stubGlobal("fetch", apiConDevolucion({ cuerpo: { error: "Solo IT puede hacer esto." }, status: 403 }));
    render(<Mostrador sesion={SOPORTE} />);
    await devolver();
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(within(screen.getByRole("grid", { name: "Equipos" })).getByText("prestado")).toBeTruthy();
  });

  it("sin equipos prestados no ofrece apuntar ninguna devolución", async () => {
    vi.stubGlobal("fetch", api({ "/api/equipos": { cuerpo: [{ id: "eq-2", nombre: "Portátil 07", estado: "disponible" }] }, "/api/prestamos/vencidos": { cuerpo: [] } }));
    render(<Mostrador sesion={SOPORTE} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Apuntar una devolución" })).toBeNull();
  });
});

describe("prestar un equipo disponible en el Mostrador de IT (HU-PRE-03)", () => {
  const DISPONIBLE = { id: "eq-1", nombre: "Monitor 03", estado: "disponible" };
  const CON_DISPONIBLE = [
    DISPONIBLE,
    { id: "eq-2", nombre: "Proyector 01", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-12-01" },
  ];

  function apiConPrestamo(prestamo: { cuerpo: unknown; status?: number }) {
    return api({
      "/api/equipos": { cuerpo: CON_DISPONIBLE },
      "/api/prestamos/vencidos": { cuerpo: [] },
      "/api/equipos/eq-1/prestamo": prestamo,
    });
  }

  async function prestar(persona: string, devolucion: string) {
    const formulario = await screen.findByRole("form", { name: "Prestar un equipo" });
    if (persona) fireEvent.change(within(formulario).getByLabelText("Persona"), { target: { value: persona } });
    if (devolucion) fireEvent.change(within(formulario).getByLabelText("Fecha de devolución"), { target: { value: devolucion } });
    fireEvent.submit(formulario);
  }

  it("el técnico presta «Monitor 03» a ana.perez@empresa.com con devolución 2099-11-20 con el token de su sesión y queda prestado a ella", async () => {
    const prestado = { ...DISPONIBLE, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
    const fetch = apiConPrestamo({ cuerpo: prestado, status: 201 });
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SOPORTE} />);
    await prestar("ana.perez@empresa.com", "2099-11-20");
    expect((await screen.findByRole("status")).textContent).toBe("«Monitor 03» queda prestado a ana.perez@empresa.com hasta el 2099-11-20.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/prestamo", {
      method: "POST",
      headers: { authorization: "Bearer token-de-soporte", "content-type": "application/json" },
      body: JSON.stringify({ persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }),
    });
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("prestado")).toBeTruthy();
    expect(within(tabla).getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(within(tabla).queryByText("disponible")).toBeNull();
  });

  it("con una devolución anterior a hoy, el préstamo aparece entre los vencidos", async () => {
    const prestado = { ...DISPONIBLE, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2020-12-10" };
    let prestadoYa = false;
    const fetch = vi.fn((ruta: string) => {
      if (ruta === "/api/equipos") return Promise.resolve(respuesta(CON_DISPONIBLE));
      if (ruta === "/api/equipos/eq-1/prestamo") {
        prestadoYa = true;
        return Promise.resolve(respuesta(prestado, 201));
      }
      if (ruta === "/api/prestamos/vencidos") {
        return Promise.resolve(respuesta(prestadoYa ? [{ id: "eq-1", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-12-10" }] : []));
      }
      return Promise.resolve(respuesta({ error: "No existe" }, 404));
    });
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SOPORTE} />);
    await prestar("ana.perez@empresa.com", "2020-12-10");
    const vencidos = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(vencidos).findByText("Monitor 03")).toBeTruthy();
    expect(within(vencidos).getByText("2020-12-10")).toBeTruthy();
  });

  it("lleva las marcas del contrato de pantallas y solo ofrece los equipos disponibles", async () => {
    vi.stubGlobal("fetch", apiConPrestamo({ cuerpo: {} }));
    render(<Mostrador sesion={SOPORTE} />);
    const formulario = await screen.findByRole("form", { name: "Prestar un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.prestarEquipo");
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    expect(selector?.value).toBe("eq-1");
    expect([...(selector?.options ?? [])].map((o) => o.value).filter(Boolean)).toEqual(["eq-1"]);
    expect(formulario.querySelector('input[name="persona"]')).toBeTruthy();
    expect(formulario.querySelector('input[name="devolucion"]')).toBeTruthy();
  });

  it("sin persona presta sin ella y enseña tal cual el 400 «Faltan la persona o la fecha de devolución»", async () => {
    const fetch = apiConPrestamo({ cuerpo: { error: "Faltan la persona o la fecha de devolución" }, status: 400 });
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SOPORTE} />);
    await prestar("", "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("Faltan la persona o la fecha de devolución");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/prestamo", expect.objectContaining({
      method: "POST", body: JSON.stringify({ devolucion: "2099-11-20" }),
    }));
  });

  it("enseña tal cual el 400 de la API «La fecha de devolución no es válida»", async () => {
    vi.stubGlobal("fetch", apiConPrestamo({ cuerpo: { error: "La fecha de devolución no es válida" }, status: 400 }));
    render(<Mostrador sesion={SOPORTE} />);
    await prestar("ana.perez@empresa.com", "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("La fecha de devolución no es válida");
  });

  it("enseña tal cual el 409 de la API «El equipo no está disponible» y vuelve a leer los equipos", async () => {
    const fetch = apiConPrestamo({ cuerpo: { error: "El equipo no está disponible" }, status: 409 });
    vi.stubGlobal("fetch", fetch);
    render(<Mostrador sesion={SOPORTE} />);
    await prestar("ana.perez@empresa.com", "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está disponible");
    await waitFor(() => {
      expect(fetch).toHaveBeenLastCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-soporte" } });
    });
  });

  it("enseña tal cual el 404 de la API «No existe el equipo»", async () => {
    vi.stubGlobal("fetch", apiConPrestamo({ cuerpo: { error: "No existe el equipo" }, status: 404 }));
    render(<Mostrador sesion={SOPORTE} />);
    await prestar("ana.perez@empresa.com", "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
  });

  it("enseña tal cual el 403 de la API «Solo IT puede hacer esto.» y el equipo sigue disponible", async () => {
    vi.stubGlobal("fetch", apiConPrestamo({ cuerpo: { error: "Solo IT puede hacer esto." }, status: 403 }));
    render(<Mostrador sesion={SOPORTE} />);
    await prestar("luis.gomez@empresa.com", "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(within(screen.getByRole("grid", { name: "Equipos" })).getByText("disponible")).toBeTruthy();
  });

  it("sin equipos disponibles no ofrece prestar ninguno", async () => {
    vi.stubGlobal("fetch", api({ "/api/equipos": { cuerpo: [CON_DISPONIBLE[1]] }, "/api/prestamos/vencidos": { cuerpo: [] } }));
    render(<Mostrador sesion={SOPORTE} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Proyector 01")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Prestar un equipo" })).toBeNull();
  });
});

describe("visibilidad de prestamos-mostrador", () => {
  const mostrador = pantallas.find((p) => p.id === "prestamos-mostrador");

  it("la ve IT: GET /api/prestamos/vencidos le responde 200", async () => {
    const fetch = api({ "/api/prestamos/vencidos": { cuerpo: [] } });
    vi.stubGlobal("fetch", fetch);
    expect(mostrador?.titulo).toBe("Mostrador de IT");
    expect(await mostrador?.visible?.(SOPORTE)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-soporte" } });
  });

  it("no la ve quien no es de IT: GET /api/prestamos/vencidos le responde 403", async () => {
    vi.stubGlobal("fetch", api({ "/api/prestamos/vencidos": { cuerpo: { error: "Solo IT puede hacer esto." }, status: 403 } }));
    expect(await mostrador?.visible?.(ANA)).toBe(false);
  });
});
