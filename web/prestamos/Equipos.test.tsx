import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-luis", persona: { email: "luis.gomez@empresa.com", nombre: "Luis" } };
const PORTATIL = "6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
const MONITOR = "0b6f2c1e-3d4a-4b5c-9d8e-7f6a5b4c3d2e";

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** El texto en la tabla de los equipos: el mismo nombre puede estar también entre las opciones del selector. */
async function enLaTabla(texto: string) {
  return within(await screen.findByRole("grid", { name: "Equipos" })).findByText(texto);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("pide la lista con el token de la sesión y enseña «Portátil 07» disponible", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta([{ id: PORTATIL, nombre: "Portátil 07", estado: "disponible" }])));
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    const fila = (await within(tabla).findByText("Portátil 07")).closest("[role=row]");
    expect(fila?.textContent).toContain("disponible");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-luis" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("HU-ACC-01: enseña el correo con el que la persona ha entrado, «luis.gomez@empresa.com»", () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Equipos sesion={SESION} />);
    expect(screen.getByText("Has entrado como luis.gomez@empresa.com.")).toBeTruthy();
  });

  it("de un equipo reservado enseña la persona y la devolución", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        respuesta([
          { id: MONITOR, nombre: "Monitor 12", estado: "disponible" },
          { id: PORTATIL, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    render(<Equipos sesion={SESION} />);
    const fila = (await screen.findByText("Portátil 07")).closest("[role=row]");
    expect(fila?.textContent).toContain("reservado");
    expect(fila?.textContent).toContain("ana.perez@empresa.com");
    expect(fila?.textContent).toContain("2099-11-20");
  });

  it("sin equipos lo dice, con la marca de la operación", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Equipos sesion={SESION} />);
    const vacia = await screen.findByText("No hay equipos dados de alta.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("lleva la marca del contrato de pantallas en la tabla de los equipos", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([{ id: PORTATIL, nombre: "Portátil 07", estado: "disponible" }])));
    render(<Equipos sesion={SESION} />);
    await enLaTabla("Portátil 07");
    expect(screen.getByRole("grid", { name: "Equipos" }).getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("sin sesión válida enseña el mensaje de la API tal cual y ningún equipo", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
    await waitFor(() => {
      expect(screen.queryByText("Portátil 07")).toBeNull();
    });
  });
});

describe("pantalla Equipos: pedir un equipo libre (HU-PRE-01)", () => {
  const DISPONIBLES = [
    { id: MONITOR, nombre: "Monitor 12", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    { id: PORTATIL, nombre: "Portátil 07", estado: "disponible" },
  ];

  /** Simula la API: GET /api/equipos da `lista` y la solicitud responde lo que diga `solicitud`. */
  function servidor(solicitud: () => Response) {
    let lista: unknown[] = DISPONIBLES;
    const fetch = vi.fn((ruta: string) => {
      if (ruta === "/api/equipos") return Promise.resolve(respuesta(lista));
      const contestacion = solicitud();
      if (contestacion.ok) {
        lista = [DISPONIBLES[0], { id: PORTATIL, nombre: "Portátil 07", estado: "reservado", persona: SESION.persona.email, devolucion: "2099-11-20" }];
      }
      return Promise.resolve(contestacion);
    });
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }

  async function elegirYPedir(id: string | null, devolucion: string) {
    await enLaTabla("Portátil 07");
    if (id) {
      const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
      if (!selector) throw new Error("No está el selector del equipo");
      fireEvent.change(selector, { target: { value: id } });
    }
    fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: devolucion } });
    fireEvent.submit(screen.getByRole("form", { name: "Pedir un equipo" }));
  }

  it("pide «Portátil 07» hasta el 2099-11-20 con el token de la sesión y la tabla lo enseña reservado a su nombre", async () => {
    const fetch = servidor(() =>
      respuesta({ id: PORTATIL, nombre: "Portátil 07", estado: "reservado", persona: SESION.persona.email, devolucion: "2099-11-20" }, 201),
    );
    render(<Equipos sesion={SESION} />);
    await elegirYPedir(PORTATIL, "2099-11-20");
    expect((await screen.findByRole("status")).textContent).toBe("«Portátil 07» queda reservado a tu nombre hasta el 2099-11-20.");
    expect(fetch).toHaveBeenCalledWith(`/api/equipos/${PORTATIL}/solicitud`, {
      method: "POST",
      headers: { authorization: "Bearer token-de-luis", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
    await waitFor(() => {
      const fila = within(screen.getByRole("grid", { name: "Equipos" })).getByText("Portátil 07").closest("[role=row]");
      expect(fila?.textContent).toContain("reservado");
      expect(fila?.textContent).toContain("luis.gomez@empresa.com");
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("solo ofrece los equipos disponibles", async () => {
    servidor(() => respuesta({}, 201));
    render(<Equipos sesion={SESION} />);
    await enLaTabla("Portátil 07");
    await waitFor(() => {
      const opciones = [...(document.querySelector<HTMLSelectElement>('select[name="id"]')?.options ?? [])].map((o) => o.textContent);
      expect(opciones).toContain("Portátil 07");
      expect(opciones).not.toContain("Monitor 12");
    });
  });

  it.each([
    [409, "El equipo no está disponible"],
    [400, "Falta la fecha de devolución"],
    [400, "La fecha de devolución no es válida"],
    [400, "La fecha de devolución ya ha pasado"],
    [404, "No existe el equipo"],
  ])("si la API responde %i, enseña «%s» tal cual", async (status, mensaje) => {
    servidor(() => respuesta({ error: mensaje }, status));
    render(<Equipos sesion={SESION} />);
    await elegirYPedir(PORTATIL, "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("sin elegir equipo no llama a la API y pide que se elija uno", async () => {
    const fetch = servidor(() => respuesta({}, 201));
    render(<Equipos sesion={SESION} />);
    await elegirYPedir(null, "2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("Elige el equipo disponible que quieres pedir.");
    expect(fetch.mock.calls.every(([ruta]) => ruta === "/api/equipos")).toBe(true);
  });

  it("lleva las marcas del contrato de pantallas en el formulario y sus campos", async () => {
    servidor(() => respuesta({}, 201));
    render(<Equipos sesion={SESION} />);
    await enLaTabla("Portátil 07");
    expect(screen.getByRole("form", { name: "Pedir un equipo" }).getAttribute("data-operacion")).toBe("prestamos.solicitarEquipo");
    expect(document.querySelector('select[name="id"]')).not.toBeNull();
    expect(screen.getByLabelText("Fecha de devolución").getAttribute("name")).toBe("devolucion");
  });
});

describe("pantallas del contexto prestamos", () => {
  it("la de los equipos la ve cualquier persona con la sesión iniciada", () => {
    const pantalla = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(pantalla).toBeDefined();
    expect(pantalla?.visible).toBeUndefined();
  });
});
