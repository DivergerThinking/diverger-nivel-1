import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION_ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("pide la lista con el token de la sesión y enseña cada equipo con su estado, persona y devolución", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        respuesta([
          { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
          { id: "pro-02", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
          { id: "mon-03", nombre: "Monitor 03", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION_ANA} />);
    // La tabla del kit puede aparecer antes que sus filas: se espera a la primera.
    await screen.findByRole("rowheader", { name: "Portátil 07" });
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    expect(tabla.textContent).toContain("Portátil 07");
    expect(tabla.textContent).toContain("disponible");
    expect(tabla.textContent).toContain("Proyector 02");
    expect(tabla.textContent).toContain("prestado");
    expect(tabla.textContent).toContain("Monitor 03");
    expect(tabla.textContent).toContain("reservado");
    expect(tabla.textContent).toContain("luis.gomez@empresa.com");
    expect(tabla.textContent).toContain("2099-11-20");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("sin equipos lo dice", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Equipos sesion={SESION_ANA} />);
    expect(await screen.findByText("No hay equipos dados de alta.")).toBeTruthy();
  });

  it("sin sesión válida enseña «Inicia sesión con Google.» tal cual", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Equipos sesion={SESION_ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
  });
});

const PORTATIL_DISPONIBLE = { id: "pc-07", nombre: "Portátil 07", estado: "disponible" };

/** Un fetch que da la lista de equipos al GET y la respuesta indicada al POST de la solicitud. */
function apiConSolicitud(cuerpo: unknown, status: number) {
  return vi.fn((_ruta: string, opciones: { method: string }) =>
    Promise.resolve(opciones.method === "POST" ? respuesta(cuerpo, status) : respuesta([PORTATIL_DISPONIBLE])),
  );
}

async function pedir(devolucion: string) {
  await screen.findByRole("form", { name: "Pedir un equipo" });
  fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: devolucion } });
  fireEvent.submit(screen.getByRole("form", { name: "Pedir un equipo" }));
}

describe("pedir un equipo disponible (HU-PRE-01)", () => {
  it("pide el «Portátil 07» con la fecha de devolución y el token de la sesión, y lo enseña reservado a su nombre", async () => {
    const fetch = apiConSolicitud(
      { id: "pc-07", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
      201,
    );
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION_ANA} />);
    await pedir("2099-11-20");
    const aviso = await screen.findByRole("status");
    expect(aviso.textContent).toContain("Portátil 07");
    expect(aviso.textContent).toContain("2099-11-20");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-ana", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    expect(tabla.textContent).toContain("reservado");
    expect(tabla.textContent).toContain("ana.perez@empresa.com");
    // Ya no queda ningún equipo disponible que pedir.
    expect(screen.queryByRole("form", { name: "Pedir un equipo" })).toBeNull();
    expect(screen.getByText("Ahora no hay ningún equipo disponible para pedir.")).toBeTruthy();
  });

  it("solo deja pedir los equipos disponibles", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        respuesta([{ id: "mon-03", nombre: "Monitor 03", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }]),
      ),
    );
    render(<Equipos sesion={SESION_ANA} />);
    expect(await screen.findByText("Ahora no hay ningún equipo disponible para pedir.")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Pedir un equipo" })).toBeNull();
  });

  it("enseña los errores del contrato tal cual", async () => {
    const errores = [
      [409, "El equipo no está disponible"],
      [404, "No existe el equipo"],
      [400, "Falta la fecha de devolución"],
      [400, "La fecha de devolución no es válida"],
      [400, "La fecha de devolución ya ha pasado"],
      [401, "Inicia sesión con Google."],
    ] as const;
    for (const [status, mensaje] of errores) {
      vi.stubGlobal("fetch", apiConSolicitud({ error: mensaje }, status));
      render(<Equipos sesion={SESION_ANA} />);
      await pedir("2099-11-20");
      expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
      expect(screen.queryByRole("status")).toBeNull();
      cleanup();
    }
  });
});

describe("validar la fecha de devolución al pedir un equipo (HU-PRE-05)", () => {
  it("pide con la fecha pasada que indica la persona y enseña «La fecha de devolución ya ha pasado» tal cual", async () => {
    const fetch = apiConSolicitud({ error: "La fecha de devolución ya ha pasado" }, 400);
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION_ANA} />);
    await pedir("2020-11-19");
    expect((await screen.findByRole("alert")).textContent).toBe("La fecha de devolución ya ha pasado");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/pc-07/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-ana", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2020-11-19" }),
    });
    // El equipo sigue disponible y se puede volver a pedir con otra fecha.
    expect(screen.getByRole("form", { name: "Pedir un equipo" })).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("pantallas de prestamos", () => {
  it("la de equipos la ve cualquiera con la sesión iniciada", () => {
    const equipos = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(equipos?.titulo).toBe("Equipos");
    expect(equipos?.visible).toBeUndefined();
  });
});
