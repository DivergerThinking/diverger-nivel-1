import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Mostrador } from "./Mostrador.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

const LISTA = [
  { id: "pr-01", nombre: "Proyector 01", estado: "disponible" },
  { id: "pc-07", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/**
 * La API simulada: GET /api/equipos responde `lista`, GET /api/prestamos/vencidos responde `vencidos` (uno por llamada si
 * es una lista), POST /api/equipos/{id}/entrega responde `entrega`, POST /api/equipos/{id}/prestamo responde `prestamo` y
 * POST /api/equipos/{id}/devolucion responde `devolucion`.
 */
function simular(
  lista: Response,
  entrega: Response = respuesta({}, 500),
  vencidos: Response | Response[] = respuesta([]),
  prestamo: Response = respuesta({}, 500),
  devolucion: Response = respuesta({}, 500),
) {
  const respuestasVencidos = Array.isArray(vencidos) ? [...vencidos] : null;
  const fetch = vi.fn((ruta: string, opciones: { method: string }) => {
    if (opciones.method === "POST" && ruta.endsWith("/entrega")) return Promise.resolve(entrega);
    if (opciones.method === "POST" && ruta.endsWith("/prestamo")) return Promise.resolve(prestamo);
    if (opciones.method === "POST" && ruta.endsWith("/devolucion")) return Promise.resolve(devolucion);
    if (ruta === "/api/prestamos/vencidos") {
      if (!respuestasVencidos) return Promise.resolve((vencidos as Response).clone());
      return Promise.resolve(respuestasVencidos.length > 1 ? (respuestasVencidos.shift() as Response) : (respuestasVencidos[0] as Response).clone());
    }
    return Promise.resolve(lista);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

async function entregar() {
  const formulario = await screen.findByRole("form", { name: "Entregar un equipo" });
  fireEvent.submit(formulario);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Mostrador de IT", () => {
  it("enseña los equipos con su estado, persona y devolución, pedidos con el token de la sesión", async () => {
    const fetch = simular(respuesta(LISTA));
    render(<Mostrador sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos del mostrador" });
    const fila = (await within(tabla).findByText("Portátil 07")).closest<HTMLElement>('[role="row"]');
    if (!fila) throw new Error("Falta la fila del equipo reservado");
    expect(within(fila).getByText("reservado")).toBeTruthy();
    expect(within(fila).getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(within(fila).getByText("2099-11-20")).toBeTruthy();
    expect(within(tabla).getByText("Proyector 01")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin equipos lo dice, con la marca de la operación", async () => {
    simular(respuesta([]));
    render(<Mostrador sesion={SESION} />);
    const vacia = await screen.findByText("Todavía no hay equipos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("enseña los préstamos vencidos con el equipo, la persona y la devolución, pedidos con el token de la sesión", async () => {
    const fetch = simular(
      respuesta(LISTA),
      respuesta({}, 500),
      respuesta([{ id: "pr-01", nombre: "Proyector 01", persona: "luis.gomez@empresa.com", devolucion: "2020-12-01" }]),
    );
    render(<Mostrador sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    const fila = (await within(tabla).findByText("Proyector 01")).closest<HTMLElement>('[role="row"]');
    if (!fila) throw new Error("Falta la fila del préstamo vencido");
    expect(within(fila).getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(within(fila).getByText("2020-12-01")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin préstamos vencidos lo dice, con la marca de la operación", async () => {
    simular(respuesta(LISTA));
    render(<Mostrador sesion={SESION} />);
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("enseña tal cual el error de la API al listar los vencidos", async () => {
    simular(respuesta(LISTA), respuesta({}, 500), respuesta({ error: "Solo IT puede hacer esto." }, 403));
    render(<Mostrador sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });
});

describe("entregar un equipo reservado desde el Mostrador de IT (HU-PRE-02)", () => {
  it("entrega el equipo reservado con el token de la sesión y lo enseña prestado a la misma persona y devolución", async () => {
    const fetch = simular(
      respuesta(LISTA),
      respuesta({ id: "pc-07", nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }),
    );
    render(<Mostrador sesion={SESION} />);
    await entregar();
    expect((await screen.findByRole("status")).textContent).toBe("«Portátil 07» queda prestado a ana.perez@empresa.com hasta el 2099-11-20.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/entrega", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
    const tabla = screen.getByRole("grid", { name: "Equipos del mostrador" });
    const fila = (await within(tabla).findByText("prestado")).closest<HTMLElement>('[role="row"]');
    if (!fila) throw new Error("Falta la fila del equipo prestado");
    expect(within(fila).getByText("Portátil 07")).toBeTruthy();
  });

  it("solo deja elegir los equipos reservados", async () => {
    simular(respuesta(LISTA));
    render(<Mostrador sesion={SESION} />);
    await screen.findByRole("form", { name: "Entregar un equipo" });
    const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
    expect(selector?.value).toBe("pc-07");
    expect([...(selector?.options ?? [])].map((opcion) => opcion.value).filter(Boolean)).toEqual(["pc-07"]);
  });

  it.each([
    [409, "El equipo no está reservado"],
    [404, "No existe el equipo"],
    [403, "Solo IT puede hacer esto."],
  ])("enseña tal cual el %i «%s» de la API", async (status, mensaje) => {
    simular(respuesta(LISTA), respuesta({ error: mensaje }, status));
    render(<Mostrador sesion={SESION} />);
    await entregar();
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });

  it("lleva las marcas del contrato de pantallas", async () => {
    simular(respuesta(LISTA));
    render(<Mostrador sesion={SESION} />);
    const formulario = await screen.findByRole("form", { name: "Entregar un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.entregarEquipo");
    expect(formulario.querySelector('select[name="id"]')).not.toBeNull();
  });

  it("sin equipos reservados no enseña el formulario y lo dice", async () => {
    simular(respuesta([LISTA[0]]));
    render(<Mostrador sesion={SESION} />);
    expect(await screen.findByText("Ahora no hay ningún equipo reservado para entregar.")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Entregar un equipo" })).toBeNull();
  });
});

async function prestar(persona: string, devolucion: string) {
  const formulario = await screen.findByRole("form", { name: "Prestar un equipo" });
  fireEvent.change(within(formulario).getByLabelText("Persona"), { target: { value: persona } });
  fireEvent.change(within(formulario).getByLabelText("Fecha de devolución"), { target: { value: devolucion } });
  fireEvent.submit(formulario);
}

describe("prestar un equipo disponible desde el Mostrador de IT (HU-PRE-03)", () => {
  const PRESTADO = { id: "pr-01", nombre: "Proyector 01", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };

  it("presta el equipo elegido con la persona y la fecha, con el token de la sesión, y lo enseña prestado", async () => {
    const fetch = simular(respuesta(LISTA), respuesta({}, 500), respuesta([]), respuesta(PRESTADO, 201));
    render(<Mostrador sesion={SESION} />);
    await prestar("ana.perez@empresa.com", "2099-11-20");
    expect((await screen.findByRole("status")).textContent).toBe("«Proyector 01» queda prestado a ana.perez@empresa.com hasta el 2099-11-20.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pr-01/prestamo", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }),
    });
    const tabla = screen.getByRole("grid", { name: "Equipos del mostrador" });
    const fila = (await within(tabla).findByText("Proyector 01")).closest<HTMLElement>('[role="row"]');
    if (!fila) throw new Error("Falta la fila del equipo prestado");
    expect(await within(fila).findByText("prestado")).toBeTruthy();
    expect(within(fila).getByText("ana.perez@empresa.com")).toBeTruthy();
  });

  it("con una fecha pasada, el préstamo aparece ya entre los vencidos", async () => {
    const vencido = { id: "pr-01", nombre: "Proyector 01", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" };
    simular(respuesta(LISTA), respuesta({}, 500), [respuesta([]), respuesta([vencido])], respuesta({ ...PRESTADO, devolucion: "2020-12-01" }, 201));
    render(<Mostrador sesion={SESION} />);
    await screen.findByText("No hay préstamos vencidos.");
    await prestar("ana.perez@empresa.com", "2020-12-01");
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(tabla).findByText("2020-12-01")).toBeTruthy();
    expect(within(tabla).getByText("Proyector 01")).toBeTruthy();
  });

  it("solo deja elegir los equipos disponibles y presta el elegido", async () => {
    const lista = [...LISTA, { id: "mo-02", nombre: "Monitor 02", estado: "disponible" }];
    const fetch = simular(respuesta(lista), respuesta({}, 500), respuesta([]), respuesta({ ...PRESTADO, id: "mo-02", nombre: "Monitor 02" }, 201));
    render(<Mostrador sesion={SESION} />);
    const formulario = await screen.findByRole("form", { name: "Prestar un equipo" });
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    if (!selector) throw new Error("Falta el selector del equipo");
    expect([...selector.options].map((opcion) => opcion.value).filter(Boolean)).toEqual(["pr-01", "mo-02"]);
    fireEvent.change(selector, { target: { value: "mo-02" } });
    await prestar("ana.perez@empresa.com", "2099-11-20");
    expect(await screen.findByRole("status")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/mo-02/prestamo", expect.objectContaining({ method: "POST" }));
  });

  it.each([
    [400, "Faltan la persona o la fecha de devolución"],
    [400, "La fecha de devolución no es válida"],
    [409, "El equipo no está disponible"],
    [404, "No existe el equipo"],
    [403, "Solo IT puede hacer esto."],
  ])("enseña tal cual el %i «%s» de la API", async (status, mensaje) => {
    simular(respuesta(LISTA), respuesta({}, 500), respuesta([]), respuesta({ error: mensaje }, status));
    render(<Mostrador sesion={SESION} />);
    await prestar("ana.perez@empresa.com", "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });

  it("lleva las marcas del contrato de pantallas", async () => {
    simular(respuesta(LISTA));
    render(<Mostrador sesion={SESION} />);
    const formulario = await screen.findByRole("form", { name: "Prestar un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.prestarEquipo");
    expect(within(formulario).getByLabelText("Persona").getAttribute("name")).toBe("persona");
    expect(within(formulario).getByLabelText("Fecha de devolución").getAttribute("name")).toBe("devolucion");
    expect(formulario.querySelector('select[name="id"]')).not.toBeNull();
  });

  it("sin equipos disponibles no enseña el formulario y lo dice", async () => {
    simular(respuesta([LISTA[1]]));
    render(<Mostrador sesion={SESION} />);
    expect(await screen.findByText("Ahora no hay ningún equipo disponible para prestar.")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Prestar un equipo" })).toBeNull();
  });
});

async function devolver() {
  const formulario = await screen.findByRole("form", { name: "Apuntar una devolución" });
  fireEvent.submit(formulario);
}

describe("apuntar la devolución de un equipo prestado desde el Mostrador de IT (HU-PRE-04)", () => {
  const PRESTADO = { id: "pr-01", nombre: "Proyector 01", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
  const CON_PRESTADO = [PRESTADO, LISTA[1]];
  const DEVUELTO = { id: "pr-01", nombre: "Proyector 01", estado: "disponible" };

  it("apunta la devolución con el token de la sesión y enseña el equipo disponible, sin persona ni devolución", async () => {
    const fetch = simular(respuesta(CON_PRESTADO), respuesta({}, 500), respuesta([]), respuesta({}, 500), respuesta(DEVUELTO));
    render(<Mostrador sesion={SESION} />);
    await devolver();
    expect((await screen.findByRole("status")).textContent).toBe("«Proyector 01» vuelve a estar disponible.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pr-01/devolucion", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
    const tabla = screen.getByRole("grid", { name: "Equipos del mostrador" });
    const fila = (await within(tabla).findByText("disponible")).closest<HTMLElement>('[role="row"]');
    if (!fila) throw new Error("Falta la fila del equipo devuelto");
    expect(within(fila).getByText("Proyector 01")).toBeTruthy();
    expect(within(fila).queryByText("ana.perez@empresa.com")).toBeNull();
    expect(within(fila).queryByText("2099-11-20")).toBeNull();
  });

  it("un préstamo vencido deja de aparecer entre los vencidos al devolverlo", async () => {
    const vencido = { id: "pr-01", nombre: "Proyector 01", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" };
    simular(respuesta([{ ...PRESTADO, devolucion: "2020-12-01" }]), respuesta({}, 500), [respuesta([vencido]), respuesta([])], respuesta({}, 500), respuesta(DEVUELTO));
    render(<Mostrador sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(tabla).findByText("2020-12-01")).toBeTruthy();
    await devolver();
    expect(await screen.findByText("No hay préstamos vencidos.")).toBeTruthy();
  });

  it("solo deja elegir los equipos prestados y devuelve el elegido", async () => {
    const lista = [...CON_PRESTADO, { id: "mo-02", nombre: "Monitor 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-21" }];
    const fetch = simular(respuesta(lista), respuesta({}, 500), respuesta([]), respuesta({}, 500), respuesta({ id: "mo-02", nombre: "Monitor 02", estado: "disponible" }));
    render(<Mostrador sesion={SESION} />);
    const formulario = await screen.findByRole("form", { name: "Apuntar una devolución" });
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    if (!selector) throw new Error("Falta el selector del equipo");
    expect([...selector.options].map((opcion) => opcion.value).filter(Boolean)).toEqual(["pr-01", "mo-02"]);
    fireEvent.change(selector, { target: { value: "mo-02" } });
    fireEvent.submit(formulario);
    expect((await screen.findByRole("status")).textContent).toBe("«Monitor 02» vuelve a estar disponible.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/mo-02/devolucion", expect.objectContaining({ method: "POST" }));
  });

  it.each([
    [409, "El equipo no está prestado"],
    [404, "No existe el equipo"],
    [403, "Solo IT puede hacer esto."],
  ])("enseña tal cual el %i «%s» de la API", async (status, mensaje) => {
    simular(respuesta(CON_PRESTADO), respuesta({}, 500), respuesta([]), respuesta({}, 500), respuesta({ error: mensaje }, status));
    render(<Mostrador sesion={SESION} />);
    await devolver();
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });

  it("lleva las marcas del contrato de pantallas", async () => {
    simular(respuesta(CON_PRESTADO));
    render(<Mostrador sesion={SESION} />);
    const formulario = await screen.findByRole("form", { name: "Apuntar una devolución" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.devolverEquipo");
    expect(formulario.querySelector('select[name="id"]')).not.toBeNull();
  });

  it("sin equipos prestados no enseña el formulario y lo dice", async () => {
    simular(respuesta(LISTA));
    render(<Mostrador sesion={SESION} />);
    expect(await screen.findByText("Ahora no hay ningún equipo prestado para devolver.")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Apuntar una devolución" })).toBeNull();
  });
});

describe("visibilidad del Mostrador de IT", () => {
  const mostrador = pantallas.find((pantalla) => pantalla.id === "prestamos-mostrador");

  it("la ve IT, porque puede listar los vencidos", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    expect(mostrador?.titulo).toBe("Mostrador de IT");
    expect(await mostrador?.visible?.(SESION)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("no la ve quien recibe 403 al listar los vencidos", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403))));
    expect(await mostrador?.visible?.(SESION)).toBe(false);
  });
});
