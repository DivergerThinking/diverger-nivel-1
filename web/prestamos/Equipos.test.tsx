import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-empleado", persona: { email: "empleado1@empresa.com", nombre: "Empleado" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

function simular(cuerpo: unknown, status = 200) {
  const fetch = vi.fn(() => Promise.resolve(respuesta(cuerpo, status)));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

/** Simula la API por método y ruta: cada clave, como «GET /api/equipos», da las respuestas en orden. */
function simularApi(respuestas: Record<string, { cuerpo: unknown; status?: number }[]>) {
  const fetch = vi.fn((ruta: string, init?: RequestInit) => {
    const lista = respuestas[`${init?.method ?? "GET"} ${ruta}`] ?? [];
    const siguiente = lista.length > 1 ? lista.shift() : lista[0];
    return Promise.resolve(siguiente ? respuesta(siguiente.cuerpo, siguiente.status) : respuesta({ error: "No existe la ruta" }, 404));
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const PORTATIL = { id: "eq-1", nombre: "Portátil 07", estado: "disponible" };
const PROYECTOR = { id: "eq-2", nombre: "Proyector 02", estado: "prestado", persona: "empleado2@empresa.com", devolucion: "2099-11-20" };
const MONITOR = { id: "eq-3", nombre: "Monitor 03", estado: "disponible" };

const pedir = () => {
  fireEvent.submit(screen.getByRole("form", { name: "Pedir un equipo" }));
};

describe("pantalla Equipos", () => {
  it("enseña los equipos con su estado, pedidos con el token de la sesión", async () => {
    const fetch = simular([PORTATIL, PROYECTOR]);
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    const enTabla = within(tabla);
    expect(enTabla.getByText("Portátil 07")).toBeTruthy();
    expect(enTabla.getByText("disponible")).toBeTruthy();
    expect(enTabla.getByText("Proyector 02")).toBeTruthy();
    expect(enTabla.getByText("prestado")).toBeTruthy();
    expect(enTabla.getByText("empleado2@empresa.com")).toBeTruthy();
    expect(enTabla.getByText("2099-11-20")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-empleado" } });
  });

  it("sin equipos, enseña la lista vacía con la marca de su operación", async () => {
    simular([]);
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByText("No hay equipos.")).getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("enseña tal cual el 401 «Inicia sesión con Google.»", async () => {
    simular({ error: "Inicia sesión con Google." }, 401);
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

describe("pedir un equipo (HU-PRE-01)", () => {
  it("el formulario lleva la marca de la operación y sus campos se llaman como en el contrato", async () => {
    simular([PORTATIL, PROYECTOR]);
    render(<Equipos sesion={SESION} />);
    const formulario = await screen.findByRole("form", { name: "Pedir un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.solicitarEquipo");
    expect(screen.getByLabelText("Fecha de devolución").getAttribute("name")).toBe("devolucion");
    const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
    expect(selector?.value).toBe("eq-1");
    // Solo se pueden pedir los equipos disponibles.
    expect([...(selector?.options ?? [])].map((o) => o.value).filter(Boolean)).toEqual(["eq-1"]);
  });

  it("pide el equipo elegido con la fecha de devolución y el token de la sesión, y enseña la reserva", async () => {
    const reservado = { ...MONITOR, estado: "reservado", persona: "empleado1@empresa.com", devolucion: "2099-11-20" };
    const fetch = simularApi({
      "GET /api/equipos": [{ cuerpo: [PORTATIL, MONITOR] }, { cuerpo: [PORTATIL, reservado] }],
      "POST /api/equipos/eq-3/solicitud": [{ cuerpo: reservado, status: 201 }],
    });
    render(<Equipos sesion={SESION} />);
    await screen.findByRole("form", { name: "Pedir un equipo" });
    const selector = document.querySelector<HTMLSelectElement>('select[name="id"]');
    if (!selector) throw new Error("Falta el selector del equipo");
    fireEvent.change(selector, { target: { value: "eq-3" } });
    fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: "2099-11-20" } });
    pedir();
    expect((await screen.findByRole("status")).textContent).toContain("«Monitor 03» reservado a tu nombre hasta el 2099-11-20");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-3/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-empleado", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
    await waitFor(() => {
      expect(within(screen.getByRole("grid", { name: "Equipos" })).getByText("reservado")).toBeTruthy();
    });
    expect(within(screen.getByRole("grid", { name: "Equipos" })).getByText("empleado1@empresa.com")).toBeTruthy();
  });

  it("enseña tal cual el 409 «El equipo no está disponible»", async () => {
    simularApi({
      "GET /api/equipos": [{ cuerpo: [PORTATIL] }],
      "POST /api/equipos/eq-1/solicitud": [{ cuerpo: { error: "El equipo no está disponible" }, status: 409 }],
    });
    render(<Equipos sesion={SESION} />);
    await screen.findByRole("form", { name: "Pedir un equipo" });
    fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: "2099-11-20" } });
    pedir();
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está disponible");
  });

  it("enseña tal cual el 404 «No existe el equipo»", async () => {
    simularApi({
      "GET /api/equipos": [{ cuerpo: [PORTATIL] }],
      "POST /api/equipos/eq-1/solicitud": [{ cuerpo: { error: "No existe el equipo" }, status: 404 }],
    });
    render(<Equipos sesion={SESION} />);
    await screen.findByRole("form", { name: "Pedir un equipo" });
    fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: "2099-11-20" } });
    pedir();
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
  });

  it("enseña tal cual el 400 «La fecha de devolución ya ha pasado»", async () => {
    simularApi({
      "GET /api/equipos": [{ cuerpo: [PORTATIL] }],
      "POST /api/equipos/eq-1/solicitud": [{ cuerpo: { error: "La fecha de devolución ya ha pasado" }, status: 400 }],
    });
    render(<Equipos sesion={SESION} />);
    await screen.findByRole("form", { name: "Pedir un equipo" });
    fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: "2020-11-20" } });
    pedir();
    expect((await screen.findByRole("alert")).textContent).toBe("La fecha de devolución ya ha pasado");
  });
});

describe("validar la fecha de devolución (HU-PRE-05)", () => {
  it("enseña tal cual el 400 «La fecha de devolución no es válida»", async () => {
    simularApi({
      "GET /api/equipos": [{ cuerpo: [PORTATIL] }],
      "POST /api/equipos/eq-1/solicitud": [{ cuerpo: { error: "La fecha de devolución no es válida" }, status: 400 }],
    });
    render(<Equipos sesion={SESION} />);
    await screen.findByRole("form", { name: "Pedir un equipo" });
    fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: "2099-02-28" } });
    pedir();
    expect((await screen.findByRole("alert")).textContent).toBe("La fecha de devolución no es válida");
  });

  it("sin fecha, pide igualmente el equipo y enseña tal cual el 400 «Falta la fecha de devolución»", async () => {
    const fetch = simularApi({
      "GET /api/equipos": [{ cuerpo: [PORTATIL] }],
      "POST /api/equipos/eq-1/solicitud": [{ cuerpo: { error: "Falta la fecha de devolución" }, status: 400 }],
    });
    render(<Equipos sesion={SESION} />);
    await screen.findByRole("form", { name: "Pedir un equipo" });
    pedir();
    expect((await screen.findByRole("alert")).textContent).toBe("Falta la fecha de devolución");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-empleado", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "" }),
    });
  });

  it("al corregir la fecha y volver a pedir, quita el aviso del error y enseña la reserva", async () => {
    const reservado = { ...PORTATIL, estado: "reservado", persona: "empleado1@empresa.com", devolucion: "2099-11-20" };
    simularApi({
      "GET /api/equipos": [{ cuerpo: [PORTATIL] }, { cuerpo: [reservado] }],
      "POST /api/equipos/eq-1/solicitud": [
        { cuerpo: { error: "La fecha de devolución ya ha pasado" }, status: 400 },
        { cuerpo: reservado, status: 201 },
      ],
    });
    render(<Equipos sesion={SESION} />);
    await screen.findByRole("form", { name: "Pedir un equipo" });
    fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: "2020-11-20" } });
    pedir();
    expect((await screen.findByRole("alert")).textContent).toBe("La fecha de devolución ya ha pasado");
    fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: "2099-11-20" } });
    pedir();
    expect((await screen.findByRole("status")).textContent).toContain("«Portátil 07» reservado a tu nombre hasta el 2099-11-20");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("pantallas del contexto prestamos", () => {
  it("la de equipos la ve cualquier persona con la sesión iniciada", () => {
    const equipos = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(equipos?.Componente).toBe(Equipos);
    expect(equipos?.visible).toBeUndefined();
  });
});
