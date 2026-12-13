import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana Pérez" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

function simular(lista: Response) {
  const fetch = vi.fn(() => Promise.resolve(lista));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("enseña los equipos con su estado y, si está prestado, la persona y la devolución, pedidos con el token de la sesión", async () => {
    const fetch = simular(
      respuesta([
        { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
        { id: "pr-02", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
      ]),
    );
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("disponible")).toBeTruthy();
    expect(within(tabla).getByText("Proyector 02")).toBeTruthy();
    expect(within(tabla).getByText("prestado")).toBeTruthy();
    expect(within(tabla).getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2099-11-20")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("enseña un equipo disponible sin persona ni devolución y uno reservado con su persona y su devolución (HU-INV-02)", async () => {
    simular(
      respuesta([
        { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
        { id: "mo-02", nombre: "Monitor 02", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
      ]),
    );
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    const portatil = (await within(tabla).findByText("Portátil 07")).closest<HTMLElement>('[role="row"]');
    const monitor = within(tabla).getByText("Monitor 02").closest<HTMLElement>('[role="row"]');
    if (!portatil || !monitor) throw new Error("Faltan las filas de los equipos");
    expect(within(portatil).getByText("disponible")).toBeTruthy();
    expect(within(portatil).queryByText("ana.perez@empresa.com")).toBeNull();
    expect(within(portatil).queryByText("2099-11-20")).toBeNull();
    expect(within(monitor).getByText("reservado")).toBeTruthy();
    expect(within(monitor).getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(within(monitor).getByText("2099-11-20")).toBeTruthy();
  });

  it("sin equipos lo dice, con la marca de la operación", async () => {
    simular(respuesta([]));
    render(<Equipos sesion={SESION} />);
    const vacia = await screen.findByText("Todavía no hay equipos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("enseña tal cual el 401 de la API a quien no ha iniciado sesión con Google", async () => {
    simular(respuesta({ error: "Inicia sesión con Google." }, 401));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

/** La API simulada: GET /api/equipos responde `lista` y POST /api/equipos/{id}/solicitud responde `solicitud`. */
function simularConSolicitud(lista: Response, solicitud: Response) {
  const fetch = vi.fn((ruta: string, opciones: { method: string }) =>
    Promise.resolve(opciones.method === "POST" && ruta.endsWith("/solicitud") ? solicitud : lista),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

async function pedir(devolucion: string) {
  const formulario = await screen.findByRole("form", { name: "Pedir un equipo" });
  fireEvent.change(within(formulario).getByLabelText("Fecha de devolución"), { target: { value: devolucion } });
  fireEvent.submit(formulario);
}

describe("pedir un equipo desde la pantalla Equipos (HU-PRE-01)", () => {
  const LISTA = [
    { id: "mo-02", nombre: "Monitor 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
  ];

  it("pide el equipo disponible con la fecha y el token de la sesión, y lo enseña reservado a su nombre", async () => {
    const fetch = simularConSolicitud(
      respuesta(LISTA),
      respuesta({ id: "pc-07", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, 201),
    );
    render(<Equipos sesion={SESION} />);
    await pedir("2099-11-20");
    expect((await screen.findByRole("status")).textContent).toContain("Portátil 07");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-ana", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    const fila = (await within(tabla).findByText("ana.perez@empresa.com")).closest<HTMLElement>('[role="row"]');
    if (!fila) throw new Error("Falta la fila del equipo reservado");
    expect(within(fila).getByText("Portátil 07")).toBeTruthy();
    expect(within(fila).getByText("reservado")).toBeTruthy();
  });

  it("solo deja elegir los equipos disponibles", async () => {
    simularConSolicitud(respuesta(LISTA), respuesta({}, 500));
    render(<Equipos sesion={SESION} />);
    await screen.findByRole("form", { name: "Pedir un equipo" });
    const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
    expect(selector?.value).toBe("pc-07");
    expect([...(selector?.options ?? [])].map((opcion) => opcion.value).filter(Boolean)).toEqual(["pc-07"]);
  });

  it("pide el equipo que elige la persona", async () => {
    const fetch = simularConSolicitud(
      respuesta([...LISTA, { id: "pr-01", nombre: "Proyector 01", estado: "disponible" }]),
      respuesta({ id: "pr-01", nombre: "Proyector 01", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, 201),
    );
    render(<Equipos sesion={SESION} />);
    await screen.findByRole("form", { name: "Pedir un equipo" });
    const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
    if (!selector) throw new Error("Falta el selector del equipo");
    fireEvent.change(selector, { target: { value: "pr-01" } });
    await pedir("2099-11-20");
    expect(await screen.findByRole("status")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pr-01/solicitud", expect.objectContaining({ method: "POST" }));
  });

  it.each([
    [400, "Falta la fecha de devolución", ""],
    [400, "La fecha de devolución no es válida", "2099-11-20"],
    [400, "La fecha de devolución ya ha pasado", "2020-11-20"],
    [404, "No existe el equipo", "2099-11-20"],
    [409, "El equipo no está disponible", "2099-11-20"],
  ])("enseña tal cual el %i «%s» de la API", async (status, mensaje, devolucion) => {
    simularConSolicitud(respuesta(LISTA), respuesta({ error: mensaje }, status));
    render(<Equipos sesion={SESION} />);
    await pedir(devolucion);
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });

  it("lleva las marcas del contrato de pantallas", async () => {
    simularConSolicitud(respuesta(LISTA), respuesta({}, 500));
    render(<Equipos sesion={SESION} />);
    const formulario = await screen.findByRole("form", { name: "Pedir un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.solicitarEquipo");
    expect(within(formulario).getByLabelText("Fecha de devolución").getAttribute("name")).toBe("devolucion");
    expect(formulario.querySelector('select[name="id"]')).not.toBeNull();
  });

  it("sin equipos disponibles no enseña el formulario y lo dice", async () => {
    simularConSolicitud(respuesta([LISTA[0]]), respuesta({}, 500));
    render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("Ahora no hay ningún equipo disponible.")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Pedir un equipo" })).toBeNull();
  });
});

describe("pedir un equipo que otra persona se lleva a la vez (HU-PRE-05)", () => {
  it("enseña «El equipo no está disponible» y vuelve a cargar la lista con el equipo a nombre de la otra persona", async () => {
    const listas = [
      respuesta([{ id: "pc-07", nombre: "Portátil 07", estado: "disponible" }]),
      respuesta([{ id: "pc-07", nombre: "Portátil 07", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }]),
    ];
    const fetch = vi.fn((ruta: string, opciones: { method: string }) =>
      Promise.resolve(
        opciones.method === "POST" && ruta.endsWith("/solicitud")
          ? respuesta({ error: "El equipo no está disponible" }, 409)
          : (listas.shift() ?? respuesta([])),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    await pedir("2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está disponible");
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    const fila = (await within(tabla).findByText("luis.gomez@empresa.com")).closest<HTMLElement>('[role="row"]');
    if (!fila) throw new Error("Falta la fila del equipo reservado");
    expect(within(fila).getByText("reservado")).toBeTruthy();
    expect(await screen.findByText("Ahora no hay ningún equipo disponible.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/solicitud", expect.objectContaining({ method: "POST" }));
    expect(fetch.mock.calls.filter(([ruta]) => ruta === "/api/equipos")).toHaveLength(2);
  });

  it("con otro error de la API no vuelve a pedir la lista", async () => {
    const fetch = simularConSolicitud(respuesta([{ id: "pc-07", nombre: "Portátil 07", estado: "disponible" }]), respuesta({ error: "No existe el equipo" }, 404));
    render(<Equipos sesion={SESION} />);
    await pedir("2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
    expect(fetch.mock.calls.filter(([ruta]) => ruta === "/api/equipos")).toHaveLength(1);
  });
});

describe("pantallas del contexto prestamos", () => {
  it("la de equipos la ve cualquiera con la sesión iniciada", () => {
    const equipos = pantallas.find((pantalla) => pantalla.id === "prestamos-equipos");
    expect(equipos?.titulo).toBe("Equipos");
    expect(equipos?.visible).toBeUndefined();
  });
});
