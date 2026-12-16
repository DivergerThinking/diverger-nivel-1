import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { AltaEquipo } from "./AltaEquipo.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-marta", persona: { email: "marta.ruiz@empresa.com", nombre: "Marta" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La API simulada: los vencidos responden bien (la persona es de IT) y el alta responde lo que diga cada test. */
function apiDeIT(alta: () => Response) {
  return vi.fn((...[ruta]: [string, RequestInit?]) => Promise.resolve(ruta === "/api/prestamos/vencidos" ? respuesta([]) : alta()));
}

function darDeAlta(nombre: string) {
  fireEvent.change(screen.getByLabelText("Nombre del equipo"), { target: { value: nombre } });
  fireEvent.submit(screen.getByRole("form", { name: "Dar de alta un equipo" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla AltaEquipo", () => {
  it("da de alta el equipo con el token de la sesión y enseña su nombre y su estado", async () => {
    const fetch = apiDeIT(() => respuesta({ id: "6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f", nombre: "Portátil 07", estado: "disponible" }, 201));
    vi.stubGlobal("fetch", fetch);
    render(<AltaEquipo sesion={SESION} />);
    darDeAlta("Portátil 07");
    const aviso = await screen.findByRole("status");
    expect(aviso.textContent).toContain("Portátil 07");
    expect(aviso.textContent).toContain("disponible");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "POST",
      headers: { authorization: "Bearer token-de-marta", "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Portátil 07" }),
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("otra cuenta de IT da de alta «Monitor 12» con el token de su sesión y ve el equipo disponible", async () => {
    const pablo: Sesion = { token: "token-de-pablo", persona: { email: "pablo.gil@empresa.com", nombre: "Pablo" } };
    const fetch = apiDeIT(() => respuesta({ id: "0b6f2c1e-3d4a-4b5c-9d8e-7f6a5b4c3d2e", nombre: "Monitor 12", estado: "disponible" }, 201));
    vi.stubGlobal("fetch", fetch);
    render(<AltaEquipo sesion={pablo} />);
    darDeAlta("Monitor 12");
    await screen.findByText("Equipo «Monitor 12» dado de alta, en estado disponible.");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "POST",
      headers: { authorization: "Bearer token-de-pablo", "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Monitor 12" }),
    });
  });

  it("al abrirse comprueba con los préstamos vencidos, con el token de la sesión, que la persona es de IT", async () => {
    const fetch = apiDeIT(() => respuesta({}, 500));
    vi.stubGlobal("fetch", fetch);
    render(<AltaEquipo sesion={SESION} />);
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-marta" } });
    });
  });

  it("a quien no es de IT le enseña el mensaje de la API al abrirse", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    render(<AltaEquipo sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  it("lleva las marcas del contrato de pantallas: sus dos operaciones y el nombre del campo", () => {
    vi.stubGlobal("fetch", apiDeIT(() => respuesta({}, 500)));
    const { container } = render(<AltaEquipo sesion={SESION} />);
    const formulario = screen.getByRole("form", { name: "Dar de alta un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("equipos.crearEquipo");
    expect(container.querySelector('[data-operacion="prestamos.listarVencidos"]')?.contains(formulario)).toBe(true);
    expect(screen.getByLabelText("Nombre del equipo").getAttribute("name")).toBe("nombre");
  });

  it.each([
    [409, "Ya hay un equipo con ese nombre"],
    [400, "Falta el nombre del equipo"],
    [403, "Solo IT puede hacer esto."],
  ])("con un %i enseña el mensaje de la API tal cual: «%s»", async (status, mensaje) => {
    vi.stubGlobal("fetch", apiDeIT(() => respuesta({ error: mensaje }, status)));
    render(<AltaEquipo sesion={SESION} />);
    darDeAlta(" portátil 07 ");
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
  });
});

describe("pantallas del contexto equipos", () => {
  it("la del alta solo la ve quien puede leer los préstamos vencidos", async () => {
    const pantalla = pantallas.find((p) => p.id === "equipos-alta");
    expect(pantalla?.visible).toBeDefined();
    const fetch = vi.fn(() => Promise.resolve(respuesta({ error: "Solo IT puede hacer esto." }, 403)));
    vi.stubGlobal("fetch", fetch);
    expect(await pantalla?.visible?.(SESION)).toBe(false);
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-marta" } });
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    expect(await pantalla?.visible?.(SESION)).toBe(true);
  });
});
