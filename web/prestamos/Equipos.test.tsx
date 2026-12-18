import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-ana", persona: { email: "ana.lopez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

function simularApi(equipos: Response) {
  const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(equipos));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos (HU-ACC-01)", () => {
  it("pide los equipos con el token de la sesión y los enseña con su estado, persona y devolución", async () => {
    const fetch = simularApi(respuesta([
      { id: "e1", nombre: "Portátil 07", estado: "disponible" },
      { id: "e2", nombre: "Proyector 02", estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2099-11-20" },
    ]));
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("disponible")).toBeTruthy();
    expect(within(tabla).getByText("Proyector 02")).toBeTruthy();
    expect(within(tabla).getByText("prestado")).toBeTruthy();
    expect(within(tabla).getByText("luis.gil@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2099-11-20")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("sin equipos enseña la lista vacía con la marca de la operación", async () => {
    simularApi(respuesta([]));
    render(<Equipos sesion={SESION} />);
    const vacia = await screen.findByText("No hay equipos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("enseña tal cual el error de la API cuando la sesión no vale", async () => {
    simularApi(respuesta({ error: "Inicia sesión con Google." }, 401));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });

  it("enseña el «Portátil 07» disponible sin persona ni fecha de devolución (HU-INV-02)", async () => {
    simularApi(respuesta([
      { id: "e1", nombre: "Portátil 07", estado: "disponible" },
      { id: "e2", nombre: "Proyector 02", estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2099-11-20" },
    ]));
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    const portatil = (await within(tabla).findByText("Portátil 07")).closest<HTMLElement>('[role="row"]');
    const proyector = within(tabla).getByText("Proyector 02").closest<HTMLElement>('[role="row"]');
    if (!portatil || !proyector) throw new Error("No están las filas de los equipos");
    expect(within(portatil).getAllByRole("gridcell").map((c) => c.textContent)).toEqual(["disponible", "", ""]);
    expect(within(proyector).getAllByRole("gridcell").map((c) => c.textContent)).toEqual(["prestado", "luis.gil@empresa.com", "2099-11-20"]);
  });

  it("la ve cualquier persona con la sesión iniciada", () => {
    const pantalla = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(pantalla?.titulo).toBe("Equipos");
    expect(pantalla?.visible).toBeUndefined();
  });
});

const PORTATIL = { id: "e1", nombre: "Portátil 07", estado: "disponible" };
const PROYECTOR = { id: "e2", nombre: "Proyector 02", estado: "prestado", persona: "luis.gil@empresa.com", devolucion: "2099-11-20" };

/** La API simulada: GET /api/equipos da los equipos y POST …/solicitud da la respuesta de la solicitud. */
function simularSolicitud(solicitud: () => Response) {
  const fetch = vi.fn<typeof globalThis.fetch>((ruta) =>
    Promise.resolve(typeof ruta === "string" && ruta.endsWith("/solicitud") ? solicitud() : respuesta([PORTATIL, PROYECTOR])),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

async function pedir(devolucion: string) {
  const tabla = await screen.findByRole("grid", { name: "Equipos" });
  await within(tabla).findByText("Portátil 07");
  const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
  if (!selector) throw new Error("No está el selector del equipo");
  await waitFor(() => {
    expect(selector.querySelector('option[value="e1"]')).toBeTruthy();
  });
  fireEvent.change(selector, { target: { value: "e1" } });
  fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: devolucion } });
  fireEvent.submit(screen.getByRole("form", { name: "Pedir un equipo" }));
}

describe("pantalla Equipos: pedir un equipo disponible (HU-PRE-01)", () => {
  it("lleva las marcas del contrato de pantallas: el formulario con su operación, el selector «id» y el campo «devolucion»", async () => {
    simularSolicitud(() => respuesta({}));
    render(<Equipos sesion={SESION} />);
    await within(await screen.findByRole("grid", { name: "Equipos" })).findByText("Portátil 07");
    expect(screen.getByRole("form", { name: "Pedir un equipo" }).getAttribute("data-operacion")).toBe("prestamos.solicitarEquipo");
    expect(document.querySelector('select[name="id"]')).toBeTruthy();
    expect(screen.getByLabelText("Fecha de devolución").getAttribute("name")).toBe("devolucion");
  });

  it("solo deja elegir los equipos disponibles", async () => {
    simularSolicitud(() => respuesta({}));
    render(<Equipos sesion={SESION} />);
    await waitFor(() => {
      const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
      expect(Array.from(selector?.options ?? [], (o) => o.value).filter(Boolean)).toEqual(["e1"]);
    });
  });

  it("pide el equipo elegido con la fecha y el token de la sesión, y lo enseña reservado a su nombre", async () => {
    const reservado = { ...PORTATIL, estado: "reservado", persona: "ana.lopez@empresa.com", devolucion: "2099-11-20" };
    const fetch = simularSolicitud(() => respuesta(reservado, 201));
    render(<Equipos sesion={SESION} />);
    await pedir("2099-11-20");
    expect(await screen.findByText("Has pedido «Portátil 07»: queda reservado a tu nombre hasta el 2099-11-20.")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/e1/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-ana", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    const fila = (await within(tabla).findByText("ana.lopez@empresa.com")).closest<HTMLElement>('[role="row"]');
    if (!fila) throw new Error("No está la fila del Portátil 07");
    expect(within(fila).getAllByRole("gridcell").map((c) => c.textContent)).toEqual(["reservado", "ana.lopez@empresa.com", "2099-11-20"]);
  });

  for (const mensaje of ["El equipo no está disponible", "La fecha de devolución ya ha pasado", "La fecha de devolución no es válida", "Falta la fecha de devolución"]) {
    it(`enseña tal cual el error de la API «${mensaje}»`, async () => {
      simularSolicitud(() => respuesta({ error: mensaje }, mensaje === "El equipo no está disponible" ? 409 : 400));
      render(<Equipos sesion={SESION} />);
      await pedir("2020-11-20");
      expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
      expect(screen.queryByText(/Has pedido/)).toBeNull();
    });
  }

  it("sin elegir equipo no llama a la API y pide que se elija", async () => {
    const fetch = simularSolicitud(() => respuesta({}));
    render(<Equipos sesion={SESION} />);
    await within(await screen.findByRole("grid", { name: "Equipos" })).findByText("Portátil 07");
    fireEvent.submit(screen.getByRole("form", { name: "Pedir un equipo" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Elige el equipo que quieres pedir.");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
