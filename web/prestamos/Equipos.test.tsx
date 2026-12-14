import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

function simular(crear: () => Response) {
  const fetch = vi.fn(() => Promise.resolve(crear()));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

/** Simula la API: GET /api/equipos responde la lista de cada momento y la solicitud responde `solicitud`. */
function simularApi(equipos: () => unknown[], solicitud: () => Response) {
  const fetch = vi.fn((ruta: string, opciones: { method: string }) =>
    Promise.resolve(ruta === "/api/equipos" && opciones.method === "GET" ? respuesta(equipos()) : solicitud()),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const tablaDeEquipos = () => screen.findByRole("grid", { name: "Equipos" });

function pedir(devolucion: string) {
  fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: devolucion } });
  fireEvent.submit(screen.getByRole("form", { name: "Pedir un equipo" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos (HU-ACC-01)", () => {
  it("pide los equipos con el token de la sesión y enseña nombre, estado, persona y devolución", async () => {
    const fetch = simular(() =>
      respuesta([
        { id: "e1", nombre: "Monitor 02", estado: "disponible" },
        { id: "e2", nombre: "Portátil 07", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
      ]),
    );
    render(<Equipos sesion={SESION} />);
    const tabla = await tablaDeEquipos();
    expect(await within(tabla).findByText("Monitor 02")).toBeTruthy();
    expect(await within(tabla).findByText("disponible")).toBeTruthy();
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(await within(tabla).findByText("prestado")).toBeTruthy();
    expect(await within(tabla).findByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(await within(tabla).findByText("2099-11-20")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("la tabla lleva la marca de prestamos.listarEquipos", async () => {
    simular(() => respuesta([{ id: "e1", nombre: "Monitor 02", estado: "disponible" }]));
    render(<Equipos sesion={SESION} />);
    const tabla = await tablaDeEquipos();
    expect(await within(tabla).findByText("Monitor 02")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("sin equipos enseña la lista vacía con la misma marca", async () => {
    simular(() => respuesta([]));
    render(<Equipos sesion={SESION} />);
    const vacia = await screen.findByText("No hay equipos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("si la sesión no vale, enseña tal cual el mensaje de la API", async () => {
    simular(() => respuesta({ error: "Inicia sesión con Google." }, 401));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pantalla Equipos: ver los equipos y su estado (HU-EQU-02)", () => {
  it("enseña el equipo prestado con su persona y devolución, y el disponible sin ellas", async () => {
    simular(() =>
      respuesta([
        { id: "e2", nombre: "Monitor 02", estado: "disponible" },
        { id: "e1", nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
      ]),
    );
    render(<Equipos sesion={SESION} />);
    const tabla = await tablaDeEquipos();
    const prestado = (await within(tabla).findByText("Portátil 07")).closest("[role=row]");
    expect(prestado?.textContent).toContain("prestado");
    expect(prestado?.textContent).toContain("ana.perez@empresa.com");
    expect(prestado?.textContent).toContain("2099-11-20");
    const disponible = (await within(tabla).findByText("Monitor 02")).closest("[role=row]");
    expect(disponible?.textContent).toContain("disponible");
    expect(disponible?.textContent).not.toContain("@");
    expect(disponible?.textContent).not.toContain("2099-11-20");
  });

  it("sin equipos dados de alta enseña que no hay equipos", async () => {
    simular(() => respuesta([]));
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("No hay equipos.")).toBeTruthy();
    expect(screen.queryByRole("grid", { name: "Equipos" })).toBeNull();
  });
});

describe("pantalla Equipos: pedir un equipo disponible (HU-PRE-01)", () => {
  it("pide el equipo disponible con la fecha de devolución y el token de la sesión, y lo enseña reservado a su nombre", async () => {
    let lista: unknown[] = [{ id: "e1", nombre: "Portátil 07", estado: "disponible" }];
    const reservado = { id: "e1", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
    const fetch = simularApi(
      () => lista,
      () => {
        lista = [reservado];
        return respuesta(reservado, 201);
      },
    );
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByRole("form", { name: "Pedir un equipo" })).toBeTruthy();
    pedir("2099-11-20");
    const aviso = await screen.findByRole("status");
    expect(aviso.textContent).toContain("Portátil 07");
    expect(aviso.textContent).toContain("2099-11-20");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-ana", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
    const tabla = await tablaDeEquipos();
    const fila = (await within(tabla).findByText("ana.perez@empresa.com")).closest("[role=row]");
    expect(fila?.textContent).toContain("reservado");
    expect(fila?.textContent).toContain("2099-11-20");
  });

  it("pide el equipo que elige la persona entre los disponibles", async () => {
    const fetch = simularApi(
      () => [
        { id: "e1", nombre: "Monitor 02", estado: "disponible" },
        { id: "e2", nombre: "Portátil 07", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
        { id: "e3", nombre: "Proyector 01", estado: "disponible" },
      ],
      () => respuesta({ id: "e3", nombre: "Proyector 01", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, 201),
    );
    render(<Equipos sesion={SESION} />);
    await screen.findByRole("form", { name: "Pedir un equipo" });
    const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
    expect([...(selector?.options ?? [])].map((o) => o.value).filter(Boolean)).toEqual(["e1", "e3"]);
    if (selector) fireEvent.change(selector, { target: { value: "e3" } });
    pedir("2099-11-20");
    expect(await screen.findByRole("status")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e3/solicitud", expect.objectContaining({ method: "POST" }));
  });

  it("lleva las marcas del contrato de pantallas: el formulario, el equipo y la fecha", async () => {
    simular(() => respuesta([{ id: "e1", nombre: "Portátil 07", estado: "disponible" }]));
    render(<Equipos sesion={SESION} />);
    const formulario = await screen.findByRole("form", { name: "Pedir un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.solicitarEquipo");
    expect(screen.getByLabelText("Fecha de devolución").getAttribute("name")).toBe("devolucion");
    expect(document.querySelector<HTMLSelectElement>('select[name="id"]')?.value).toBe("e1");
  });

  it("sin equipos disponibles no enseña el formulario", async () => {
    simular(() => respuesta([{ id: "e1", nombre: "Portátil 07", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }]));
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("No hay equipos disponibles para pedir.")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Pedir un equipo" })).toBeNull();
  });

  it.each([
    { status: 400, mensaje: "La fecha de devolución no es válida" },
    { status: 400, mensaje: "La fecha de devolución ya ha pasado" },
    { status: 400, mensaje: "Falta la fecha de devolución" },
    { status: 409, mensaje: "El equipo no está disponible" },
    { status: 404, mensaje: "No existe el equipo" },
  ])("si la API responde $status, enseña tal cual «$mensaje»", async ({ status, mensaje }) => {
    simularApi(
      () => [{ id: "e1", nombre: "Portátil 07", estado: "disponible" }],
      () => respuesta({ error: mensaje }, status),
    );
    render(<Equipos sesion={SESION} />);
    await screen.findByRole("form", { name: "Pedir un equipo" });
    pedir("2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });
});

describe("pantallas del contexto prestamos", () => {
  it("la pantalla de equipos la ve cualquiera que haya iniciado sesión", () => {
    const equipos = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(equipos?.Componente).toBe(Equipos);
    expect(equipos?.visible).toBeUndefined();
  });
});
