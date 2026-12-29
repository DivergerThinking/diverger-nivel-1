import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Mostrador } from "./Mostrador.js";
import { pantallas } from "./index.js";

const IT: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };
const LUIS: Sesion = { token: "token-de-luis", persona: { email: "luis.gomez@empresa.com", nombre: "Luis Gómez" } };

const VENCIDOS = [{ id: "eq-7", nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" }];

const EQUIPOS = [
  { id: "eq-7", nombre: "Portátil 07", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
  { id: "eq-2", nombre: "Proyector 02", estado: "disponible" },
  { id: "eq-3", nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La API simulada: los vencidos, los equipos y la entrega con POST /api/equipos/{id}/entrega. */
function simular(entrega: () => Response = () => respuesta({ error: "No existe." }, 404), vencidos: unknown = VENCIDOS) {
  const fetch = vi.fn((ruta: string) => {
    if (ruta === "/api/prestamos/vencidos") return Promise.resolve(respuesta(vencidos));
    if (ruta === "/api/equipos") return Promise.resolve(respuesta(EQUIPOS));
    return Promise.resolve(entrega());
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Mostrador de IT", () => {
  it("al abrirla lee los préstamos vencidos con el token de la sesión y enseña el equipo, la persona y la devolución", async () => {
    const fetch = simular();
    render(<Mostrador sesion={IT} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2020-11-20")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("sin préstamos vencidos lo dice, con la marca de la operación", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Mostrador sesion={IT} />);
    const vacia = await screen.findByText("No hay préstamos vencidos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarVencidos");
  });

  it("a un empleado que no es de IT le enseña tal cual el 403 de la API (HU-ACC-02, criterio 3)", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<Mostrador sesion={LUIS} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("enseña los equipos con su nombre, estado, persona y devolución, con la marca de la operación", async () => {
    const fetch = simular();
    render(<Mostrador sesion={IT} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos del mostrador" });
    const reservado = (await within(tabla).findByText("Portátil 07")).closest('[role="row"]');
    expect(reservado?.textContent).toContain("reservado");
    expect(reservado?.textContent).toContain("luis.gomez@empresa.com");
    expect(reservado?.textContent).toContain("2099-11-20");
    expect(within(tabla).getByText("Proyector 02").closest('[role="row"]')?.textContent).toContain("disponible");
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("entrega el equipo reservado con el token de la sesión y lo enseña prestado con la misma persona y devolución (HU-PRE-02, criterio 1)", async () => {
    const prestado = { id: "eq-7", nombre: "Portátil 07", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" };
    const fetch = simular(() => respuesta(prestado));
    render(<Mostrador sesion={IT} />);
    const formulario = await screen.findByRole("form", { name: "Entregar un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.entregarEquipo");
    expect(formulario.querySelector<HTMLSelectElement>('select[name="id"]')?.value).toBe("eq-7");
    expect(formulario.querySelector('select[name="id"] option[value="eq-2"]')).toBeNull();
    fireEvent.submit(formulario);
    expect((await screen.findByRole("status")).textContent).toBe("Portátil 07 queda prestado a luis.gomez@empresa.com hasta el 2099-11-20.");
    const tabla = screen.getByRole("grid", { name: "Equipos del mostrador" });
    await waitFor(() => {
      expect(within(tabla).getByText("Portátil 07").closest('[role="row"]')?.textContent).toContain("prestado");
    });
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-7/entrega", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
  });

  it.each<[number, string]>([
    [409, "El equipo no está reservado"],
    [404, "No existe el equipo"],
  ])("si la entrega falla con %i enseña tal cual «%s» (HU-PRE-02)", async (status, mensaje) => {
    simular(() => respuesta({ error: mensaje }, status));
    render(<Mostrador sesion={IT} />);
    fireEvent.submit(await screen.findByRole("form", { name: "Entregar un equipo" }));
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("sin equipos reservados no deja entregar", async () => {
    vi.stubGlobal("fetch", (ruta: string) => Promise.resolve(respuesta(ruta === "/api/equipos" ? [EQUIPOS[1]] : [])));
    render(<Mostrador sesion={IT} />);
    await within(await screen.findByRole("grid", { name: "Equipos del mostrador" })).findByText("Proyector 02");
    expect(screen.getByRole("button", { name: "Entregar" }).hasAttribute("disabled")).toBe(true);
  });

  it("presta un equipo disponible con la persona y la devolución, con el token de la sesión, y lo enseña prestado (HU-PRE-03, criterio 1)", async () => {
    const prestado = { id: "eq-2", nombre: "Proyector 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
    const fetch = simular(() => respuesta(prestado, 201));
    render(<Mostrador sesion={IT} />);
    const formulario = await screen.findByRole("form", { name: "Prestar un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.prestarEquipo");
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    expect(selector?.value).toBe("eq-2");
    expect(formulario.querySelector('select[name="id"] option[value="eq-7"]')).toBeNull();
    const persona = formulario.querySelector<HTMLInputElement>('input[name="persona"]');
    const devolucion = formulario.querySelector<HTMLInputElement>('input[name="devolucion"]');
    if (!persona || !devolucion) throw new Error("Faltan los campos persona y devolucion");
    fireEvent.change(persona, { target: { value: "ana.perez@empresa.com" } });
    fireEvent.change(devolucion, { target: { value: "2099-11-20" } });
    fireEvent.submit(formulario);
    expect((await screen.findByRole("status")).textContent).toBe("Proyector 02 queda prestado a ana.perez@empresa.com hasta el 2099-11-20.");
    const tabla = screen.getByRole("grid", { name: "Equipos del mostrador" });
    await waitFor(() => {
      expect(within(tabla).getByText("Proyector 02").closest('[role="row"]')?.textContent).toContain("prestado");
    });
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-2/prestamo", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }),
    });
  });

  it.each<[number, string]>([
    [400, "Faltan la persona o la fecha de devolución"],
    [400, "La fecha de devolución no es válida"],
    [409, "El equipo no está disponible"],
    [404, "No existe el equipo"],
  ])("si el préstamo falla con %i enseña tal cual «%s» (HU-PRE-03)", async (status, mensaje) => {
    simular(() => respuesta({ error: mensaje }, status));
    render(<Mostrador sesion={IT} />);
    fireEvent.submit(await screen.findByRole("form", { name: "Prestar un equipo" }));
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("sin equipos disponibles no deja prestar", async () => {
    vi.stubGlobal("fetch", (ruta: string) => Promise.resolve(respuesta(ruta === "/api/equipos" ? [EQUIPOS[0]] : [])));
    render(<Mostrador sesion={IT} />);
    await within(await screen.findByRole("grid", { name: "Equipos del mostrador" })).findByText("Portátil 07");
    expect(screen.getByRole("button", { name: "Prestar" }).hasAttribute("disabled")).toBe(true);
  });

  it("apunta la devolución del equipo prestado con el token de la sesión y lo enseña disponible, sin persona ni devolución (HU-PRE-04, criterio 1)", async () => {
    const disponible = { id: "eq-3", nombre: "Monitor 03", estado: "disponible" };
    const fetch = simular(() => respuesta(disponible));
    render(<Mostrador sesion={IT} />);
    const formulario = await screen.findByRole("form", { name: "Apuntar una devolución" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.devolverEquipo");
    await waitFor(() => {
      expect(formulario.querySelector<HTMLSelectElement>('select[name="id"]')?.value).toBe("eq-3");
    });
    expect(formulario.querySelector('select[name="id"] option[value="eq-7"]')).toBeNull();
    expect(formulario.querySelector('select[name="id"] option[value="eq-2"]')).toBeNull();
    fireEvent.submit(formulario);
    expect((await screen.findByRole("status")).textContent).toBe("Monitor 03 vuelve a estar disponible.");
    const tabla = screen.getByRole("grid", { name: "Equipos del mostrador" });
    await waitFor(() => {
      const fila = within(tabla).getByText("Monitor 03").closest('[role="row"]');
      expect(fila?.textContent).toContain("disponible");
      expect(fila?.textContent).not.toContain("ana.perez@empresa.com");
      expect(fila?.textContent).not.toContain("2099-11-20");
    });
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-3/devolucion", { method: "POST", headers: { authorization: "Bearer token-de-it" } });
  });

  it("al apuntar la devolución de un equipo vencido lo quita de los préstamos vencidos y deja los demás", async () => {
    const vencido = { id: "eq-3", nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-11-25" };
    simular(() => respuesta({ id: "eq-3", nombre: "Monitor 03", estado: "disponible" }), [...VENCIDOS, vencido]);
    render(<Mostrador sesion={IT} />);
    const tabla = await screen.findByRole("grid", { name: "Préstamos vencidos" });
    expect(await within(tabla).findByText("Monitor 03")).toBeTruthy();
    const formulario = await screen.findByRole("form", { name: "Apuntar una devolución" });
    await waitFor(() => {
      expect(formulario.querySelector<HTMLSelectElement>('select[name="id"]')?.value).toBe("eq-3");
    });
    fireEvent.submit(formulario);
    expect((await screen.findByRole("status")).textContent).toBe("Monitor 03 vuelve a estar disponible.");
    await waitFor(() => {
      expect(within(tabla).queryByText("Monitor 03")).toBeNull();
    });
    expect(within(tabla).getByText("Portátil 07")).toBeTruthy();
  });

  /** Las filas de «Préstamos vencidos», en su orden, sin la cabecera. */
  const filasVencidas = () =>
    within(screen.getByRole("grid", { name: "Préstamos vencidos" }))
      .getAllByRole("row")
      .slice(1)
      .map((fila) => fila.textContent);

  it("al prestar con una fecha de devolución anterior a hoy lo añade a los préstamos vencidos, en su orden (HU-PRE-03, criterio 2)", async () => {
    const prestado = { id: "eq-2", nombre: "Proyector 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2026-12-25" };
    const reciente = { id: "eq-9", nombre: "Cámara 09", persona: "luis.gomez@empresa.com", devolucion: "2026-12-26" };
    simular(() => respuesta(prestado, 201), [...VENCIDOS, reciente]);
    // Las 23:30 UTC del 25 ya son el 26 en Madrid: el que vencía el 25 está vencido.
    render(<Mostrador sesion={IT} ahora={() => new Date("2026-12-25T23:30:00Z")} />);
    await screen.findByRole("grid", { name: "Préstamos vencidos" });
    fireEvent.submit(await screen.findByRole("form", { name: "Prestar un equipo" }));
    await screen.findByRole("status");
    await waitFor(() => {
      expect(filasVencidas()).toEqual([
        "Portátil 07luis.gomez@empresa.com2020-11-20",
        "Proyector 02ana.perez@empresa.com2026-12-25",
        "Cámara 09luis.gomez@empresa.com2026-12-26",
      ]);
    });
  });

  it("al entregar una reserva cuya fecha de devolución ya ha pasado la añade a los préstamos vencidos", async () => {
    const prestado = { id: "eq-7", nombre: "Portátil 07", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2026-12-25" };
    simular(() => respuesta(prestado), []);
    render(<Mostrador sesion={IT} ahora={() => new Date("2026-12-26T10:00:00Z")} />);
    await screen.findByText("No hay préstamos vencidos.");
    fireEvent.submit(await screen.findByRole("form", { name: "Entregar un equipo" }));
    await screen.findByRole("status");
    await waitFor(() => {
      expect(filasVencidas()).toEqual(["Portátil 07luis.gomez@empresa.com2026-12-25"]);
    });
  });

  it("al prestar con la fecha de devolución de hoy no lo añade a los préstamos vencidos", async () => {
    const prestado = { id: "eq-2", nombre: "Proyector 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2026-12-26" };
    simular(() => respuesta(prestado, 201));
    render(<Mostrador sesion={IT} ahora={() => new Date("2026-12-26T10:00:00Z")} />);
    await screen.findByRole("grid", { name: "Préstamos vencidos" });
    fireEvent.submit(await screen.findByRole("form", { name: "Prestar un equipo" }));
    await screen.findByRole("status");
    expect(filasVencidas()).toEqual(["Portátil 07luis.gomez@empresa.com2020-11-20"]);
  });

  it.each<[number, string]>([
    [409, "El equipo no está prestado"],
    [404, "No existe el equipo"],
  ])("si la devolución falla con %i enseña tal cual «%s» (HU-PRE-04)", async (status, mensaje) => {
    simular(() => respuesta({ error: mensaje }, status));
    render(<Mostrador sesion={IT} />);
    const formulario = await screen.findByRole("form", { name: "Apuntar una devolución" });
    await waitFor(() => {
      expect(formulario.querySelector<HTMLSelectElement>('select[name="id"]')?.value).toBe("eq-3");
    });
    fireEvent.submit(formulario);
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("sin equipos prestados no deja apuntar una devolución", async () => {
    vi.stubGlobal("fetch", (ruta: string) => Promise.resolve(respuesta(ruta === "/api/equipos" ? [EQUIPOS[0], EQUIPOS[1]] : [])));
    render(<Mostrador sesion={IT} />);
    await within(await screen.findByRole("grid", { name: "Equipos del mostrador" })).findByText("Portátil 07");
    expect(screen.getByRole("button", { name: "Apuntar devolución" }).hasAttribute("disabled")).toBe(true);
  });

  it("la ve IT, porque GET /api/prestamos/vencidos le responde 200", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([])));
    vi.stubGlobal("fetch", fetch);
    const pantalla = pantallas.find((p) => p.id === "prestamos-mostrador");
    expect(pantalla?.visible).toBeDefined();
    expect(await pantalla?.visible?.(IT)).toBe(true);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("no la ve un empleado que no es de IT, porque GET /api/prestamos/vencidos le responde 403", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    const pantalla = pantallas.find((p) => p.id === "prestamos-mostrador");
    expect(await pantalla?.visible?.(LUIS)).toBe(false);
  });
});
