import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const tabla = async () => within(await screen.findByRole("grid", { name: "Equipos" }));

/** La API simulada: GET /api/equipos responde con `equipos` y la solicitud con `solicitud`. */
function apiFalsa(equipos: unknown[], solicitud: () => Response = () => respuesta({})) {
  return vi.fn<(ruta: string, opciones?: RequestInit) => Promise<Response>>((ruta) =>
    Promise.resolve(ruta === "/api/equipos" ? respuesta(equipos) : solicitud()),
  );
}

async function pedir(devolucion: string) {
  fireEvent.change(await screen.findByLabelText("Fecha de devolución"), { target: { value: devolucion } });
  fireEvent.submit(screen.getByRole("form", { name: "Pedir un equipo" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("pide los equipos con el token de la sesión y enseña su estado, persona y devolución", async () => {
    const equipos = [
      { id: "eq-1", nombre: "Portátil 07", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
      { id: "eq-2", nombre: "Proyector 02", estado: "disponible" },
    ];
    const fetch = vi.fn(() => Promise.resolve(respuesta(equipos)));
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    const filas = await tabla();
    expect(filas.getByText("Portátil 07")).toBeTruthy();
    expect(filas.getByText("prestado")).toBeTruthy();
    expect(filas.getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(filas.getByText("2099-11-20")).toBeTruthy();
    expect(filas.getByText("Proyector 02")).toBeTruthy();
    expect(filas.getByText("disponible")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("enseña el prestado con su persona y su devolución y el disponible sin persona ni devolución (HU-INV-02)", async () => {
    const equipos = [
      { id: "eq-1", nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
      { id: "eq-2", nombre: "Proyector 02", estado: "disponible" },
    ];
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta(equipos)));
    render(<Equipos sesion={SESION} />);
    const filas = (await tabla()).getAllByRole("row");
    const portatil = filas.find((f) => f.textContent.includes("Portátil 07"));
    const proyector = filas.find((f) => f.textContent.includes("Proyector 02"));
    expect(portatil?.textContent).toBe("Portátil 07prestadoana.perez@empresa.com2099-11-20");
    expect(proyector?.textContent).toBe("Proyector 02disponible");
  });

  it("lleva la marca de la operación, también con la lista vacía", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    const { container } = render(<Equipos sesion={SESION} />);
    expect(await screen.findByText("No hay equipos dados de alta.")).toBeTruthy();
    expect(container.querySelector('[data-operacion="prestamos.listarEquipos"]')).toBeTruthy();
  });

  it("sin sesión válida enseña el 401 de la API tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pedir un equipo en la pantalla Equipos (HU-PRE-01)", () => {
  const DISPONIBLES = [
    { id: "eq-1", nombre: "Portátil 07", estado: "disponible" },
    { id: "eq-2", nombre: "Proyector 02", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    { id: "eq-3", nombre: "Monitor 03", estado: "disponible" },
  ];

  it("lleva las marcas del contrato de pantallas: la operación en el formulario y los campos como en el contrato", async () => {
    vi.stubGlobal("fetch", apiFalsa(DISPONIBLES));
    const { container } = render(<Equipos sesion={SESION} />);
    await tabla();
    expect(screen.getByRole("form", { name: "Pedir un equipo" }).getAttribute("data-operacion")).toBe("prestamos.pedirEquipo");
    expect(container.querySelector('input[name="devolucion"]')).toBeTruthy();
    expect(container.querySelector('select[name="id"]')).toBeTruthy();
  });

  it("solo deja elegir los equipos disponibles", async () => {
    vi.stubGlobal("fetch", apiFalsa(DISPONIBLES));
    const { container } = render(<Equipos sesion={SESION} />);
    await tabla();
    const opciones = [...container.querySelectorAll<HTMLOptionElement>('select[name="id"] option')].map((o) => o.value).filter(Boolean);
    expect(opciones).toEqual(["eq-1", "eq-3"]);
  });

  it("pide el equipo elegido con el token de la sesión y la devolución, y enseña la reserva", async () => {
    const reservado = { id: "eq-1", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
    const fetch = apiFalsa(DISPONIBLES, () => respuesta(reservado, 201));
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    await tabla();
    await pedir("2099-11-20");
    expect((await screen.findByRole("status")).textContent).toBe("Portátil 07 reservado a ana.perez@empresa.com hasta el 2099-11-20.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-ana", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
    // Después vuelve a leer la lista para enseñar el equipo reservado.
    expect(fetch.mock.calls.filter(([ruta]) => ruta === "/api/equipos")).toHaveLength(2);
  });

  it("pide otro equipo disponible si la persona lo elige", async () => {
    const fetch = apiFalsa(DISPONIBLES, () => respuesta({ id: "eq-3", nombre: "Monitor 03", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, 201));
    vi.stubGlobal("fetch", fetch);
    const { container } = render(<Equipos sesion={SESION} />);
    await tabla();
    const selector = container.querySelector<HTMLSelectElement>('select[name="id"]');
    if (!selector) throw new Error("Falta el selector de equipo");
    fireEvent.change(selector, { target: { value: "eq-3" } });
    await pedir("2099-11-20");
    expect(await screen.findByRole("status")).toBeTruthy();
    expect(fetch.mock.calls.some(([ruta, opciones]) => ruta === "/api/equipos/eq-3/solicitud" && opciones?.method === "POST")).toBe(true);
  });

  it.each([
    ["Falta la fecha de devolución", 400],
    ["La fecha de devolución no es válida", 400],
    ["La fecha de devolución ya ha pasado", 400],
    ["No existe el equipo", 404],
    ["El equipo no está disponible", 409],
  ])("enseña el error de la solicitud tal cual: %s", async (mensaje, status) => {
    vi.stubGlobal("fetch", apiFalsa(DISPONIBLES, () => respuesta({ error: mensaje }, status)));
    render(<Equipos sesion={SESION} />);
    await tabla();
    await pedir("2020-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });

  it("sin equipos disponibles no deja pedir", async () => {
    vi.stubGlobal("fetch", apiFalsa([DISPONIBLES[1]]));
    render(<Equipos sesion={SESION} />);
    await tabla();
    expect(screen.getByRole("button", { name: "Pedir" }).hasAttribute("disabled")).toBe(true);
  });
});

describe("pantallas del contexto prestamos", () => {
  it("la de equipos la ve cualquiera con la sesión iniciada", () => {
    const equipos = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(equipos?.Componente).toBe(Equipos);
    expect(equipos?.visible).toBeUndefined();
  });
});
