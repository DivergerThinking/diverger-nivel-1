import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const ANA: Sesion = { token: "token-de-ana", persona: { email: "ana.perez@empresa.com", nombre: "Ana" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

const EQUIPOS = [
  { id: "eq-1", nombre: "Portátil 07", estado: "disponible" },
  { id: "eq-2", nombre: "Proyector 01", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos (HU-ACC-01)", () => {
  it("pide GET /api/equipos con el token de la sesión y enseña cada equipo con su estado, persona y devolución", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta(EQUIPOS)));
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={ANA} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("disponible")).toBeTruthy();
    expect(within(tabla).getByText("Proyector 01")).toBeTruthy();
    expect(within(tabla).getByText("prestado")).toBeTruthy();
    expect(within(tabla).getByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2099-11-20")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
  });

  it("sin equipos lo dice, con la marca de su operación", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(respuesta([]))));
    render(<Equipos sesion={ANA} />);
    const vacia = await screen.findByText("No hay equipos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("enseña tal cual el 401 de la API «Inicia sesión con Google.» y ningún equipo", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401))));
    render(<Equipos sesion={ANA} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
    expect(screen.queryByRole("grid")).toBeNull();
  });
});

describe("pedir un equipo en la pantalla Equipos (HU-PRE-01)", () => {
  const DISPONIBLES = [
    { id: "eq-1", nombre: "Monitor 03", estado: "disponible" },
    { id: "eq-2", nombre: "Portátil 07", estado: "disponible" },
    { id: "eq-3", nombre: "Proyector 01", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
  ];

  /** GET /api/equipos responde con los equipos; POST a la solicitud, con su cuerpo y su código. */
  function apiConSolicitud(solicitud: { cuerpo: unknown; status: number }) {
    return vi.fn((ruta: string) =>
      Promise.resolve(ruta.endsWith("/solicitud") ? respuesta(solicitud.cuerpo, solicitud.status) : respuesta(DISPONIBLES)));
  }

  async function pedir(fecha: string, equipo?: string) {
    const formulario = await screen.findByRole("form", { name: "Pedir un equipo" });
    if (equipo) fireEvent.change(formulario.querySelector('select[name="id"]') as HTMLSelectElement, { target: { value: equipo } });
    fireEvent.change(within(formulario).getByLabelText("Fecha de devolución"), { target: { value: fecha } });
    fireEvent.submit(formulario);
  }

  it("la empleada elige «Portátil 07», escribe la devolución y lo pide con su token; el equipo queda reservado a su nombre", async () => {
    const reservado = { id: "eq-2", nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
    const fetch = apiConSolicitud({ cuerpo: reservado, status: 201 });
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={ANA} />);
    await pedir("2099-11-20", "eq-2");
    expect((await screen.findByRole("status")).textContent).toContain("«Portátil 07» queda reservado a tu nombre hasta el 2099-11-20");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-2/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-ana", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("reservado")).toBeTruthy();
    expect(within(tabla).getByText("ana.perez@empresa.com")).toBeTruthy();
  });

  it("lleva las marcas del contrato de pantallas: la operación en el formulario y los campos con su nombre", async () => {
    vi.stubGlobal("fetch", apiConSolicitud({ cuerpo: {}, status: 201 }));
    render(<Equipos sesion={ANA} />);
    const formulario = await screen.findByRole("form", { name: "Pedir un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.solicitarEquipo");
    expect(within(formulario).getByLabelText("Fecha de devolución").getAttribute("name")).toBe("devolucion");
    const selector = formulario.querySelector<HTMLSelectElement>('select[name="id"]');
    expect(selector?.value).toBe("eq-1");
    expect([...(selector?.options ?? [])].map((o) => o.value).filter(Boolean)).toEqual(["eq-1", "eq-2"]);
  });

  it("enseña tal cual el 409 de la API «El equipo no está disponible»", async () => {
    vi.stubGlobal("fetch", apiConSolicitud({ cuerpo: { error: "El equipo no está disponible" }, status: 409 }));
    render(<Equipos sesion={ANA} />);
    await pedir("2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está disponible");
  });

  it("enseña tal cual el 404 de la API «No existe el equipo»", async () => {
    vi.stubGlobal("fetch", apiConSolicitud({ cuerpo: { error: "No existe el equipo" }, status: 404 }));
    render(<Equipos sesion={ANA} />);
    await pedir("2099-11-20");
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
  });

  it("sin fecha pide sin devolución y enseña tal cual el 400 «Falta la fecha de devolución»", async () => {
    const fetch = apiConSolicitud({ cuerpo: { error: "Falta la fecha de devolución" }, status: 400 });
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={ANA} />);
    fireEvent.submit(await screen.findByRole("form", { name: "Pedir un equipo" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Falta la fecha de devolución");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/solicitud", expect.objectContaining({ method: "POST", body: "{}" }));
  });

  it("con devolución 2026-02-30 enseña tal cual el 400 «La fecha de devolución no es válida» (HU-PRE-06)", async () => {
    const fetch = apiConSolicitud({ cuerpo: { error: "La fecha de devolución no es válida" }, status: 400 });
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={ANA} />);
    const formulario = await screen.findByRole("form", { name: "Pedir un equipo" });
    fireEvent.change(within(formulario).getByLabelText("Fecha de devolución"), { target: { value: "2026-02-30" } });
    fireEvent.submit(formulario);
    expect((await screen.findByRole("alert")).textContent).toBe("La fecha de devolución no es válida");
  });

  it("con una devolución pasada enseña tal cual el 400 «La fecha de devolución ya ha pasado» y el equipo sigue disponible (HU-PRE-06)", async () => {
    const fetch = apiConSolicitud({ cuerpo: { error: "La fecha de devolución ya ha pasado" }, status: 400 });
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={ANA} />);
    await pedir("2020-11-20", "eq-2");
    expect((await screen.findByRole("alert")).textContent).toBe("La fecha de devolución ya ha pasado");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-2/solicitud", expect.objectContaining({
      method: "POST", body: JSON.stringify({ devolucion: "2020-11-20" }),
    }));
    expect(screen.queryByRole("status")).toBeNull();
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    expect(within(tabla).getAllByText("disponible")).toHaveLength(2);
  });

  it("sin equipos disponibles no ofrece pedir ninguno", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(respuesta([DISPONIBLES[2]]))));
    render(<Equipos sesion={ANA} />);
    expect(await screen.findByText("Proyector 01")).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Pedir un equipo" })).toBeNull();
  });
});

describe("pedir a la vez que otra persona en la pantalla Equipos (HU-PRE-05)", () => {
  it("si otra petición se ha llevado «Portátil 07» a la vez, enseña tal cual el 409 «El equipo no está disponible» y la lista lo muestra a nombre de quien lo tiene", async () => {
    const antes = [{ id: "eq-1", nombre: "Portátil 07", estado: "disponible" }];
    const despues = [{ id: "eq-1", nombre: "Portátil 07", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }];
    let lecturas = 0;
    const fetch = vi.fn((ruta: string) => {
      if (ruta.endsWith("/solicitud")) return Promise.resolve(respuesta({ error: "El equipo no está disponible" }, 409));
      lecturas += 1;
      return Promise.resolve(respuesta(lecturas === 1 ? antes : despues));
    });
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={ANA} />);
    const formulario = await screen.findByRole("form", { name: "Pedir un equipo" });
    fireEvent.change(within(formulario).getByLabelText("Fecha de devolución"), { target: { value: "2099-11-20" } });
    fireEvent.submit(formulario);
    expect((await screen.findByRole("alert")).textContent).toBe("El equipo no está disponible");
    const tabla = screen.getByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("luis.gomez@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("reservado")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-1/solicitud", expect.objectContaining({
      method: "POST", headers: { authorization: "Bearer token-de-ana", "content-type": "application/json" },
    }));
    expect(fetch).toHaveBeenLastCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-ana" } });
    expect(screen.queryByRole("form", { name: "Pedir un equipo" })).toBeNull();
  });

  it("con otro error de la API no vuelve a leer la lista", async () => {
    const fetch = vi.fn((ruta: string) =>
      Promise.resolve(ruta.endsWith("/solicitud")
        ? respuesta({ error: "No existe el equipo" }, 404)
        : respuesta([{ id: "eq-1", nombre: "Portátil 07", estado: "disponible" }])));
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={ANA} />);
    fireEvent.submit(await screen.findByRole("form", { name: "Pedir un equipo" }));
    expect((await screen.findByRole("alert")).textContent).toBe("No existe el equipo");
    expect(fetch.mock.calls.filter(([ruta]) => ruta === "/api/equipos")).toHaveLength(1);
  });
});

describe("visibilidad de prestamos-equipos", () => {
  it("la ve cualquier persona con la sesión iniciada", () => {
    const equipos = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(equipos?.titulo).toBe("Equipos");
    expect(equipos?.visible).toBeUndefined();
  });
});
