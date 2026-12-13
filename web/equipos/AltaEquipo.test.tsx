import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Sesion } from "../pantallas.js";
import { AltaEquipo } from "./AltaEquipo.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-it", persona: { email: "it@empresa.com", nombre: "IT" } };

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La API simulada: GET /api/prestamos/vencidos dice si la cuenta es de IT y POST /api/equipos responde `alta`. */
function simular(alta: Response, vencidos: Response = respuesta([])) {
  const fetch = vi.fn((url: string) => Promise.resolve(url === "/api/prestamos/vencidos" ? vencidos : alta));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

async function darDeAlta(nombre: string) {
  fireEvent.change(await screen.findByLabelText("Nombre del equipo"), { target: { value: nombre } });
  fireEvent.submit(screen.getByRole("form", { name: "Dar de alta un equipo" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Alta de equipos", () => {
  it("da de alta el equipo con el token de la sesión y enseña su id, su nombre y su estado", async () => {
    const fetch = simular(respuesta({ id: "pc-07", nombre: "Portátil 07", estado: "disponible" }, 201));
    render(<AltaEquipo sesion={SESION} />);
    await darDeAlta("Portátil 07");
    expect(await screen.findByText("pc-07")).toBeTruthy();
    expect(screen.getByText("Portátil 07")).toBeTruthy();
    expect(screen.getByText("disponible")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", {
      method: "POST",
      headers: { authorization: "Bearer token-de-it", "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Portátil 07" }),
    });
  });

  it("enseña tal cual el 403 de la API a una cuenta que no es de IT", async () => {
    simular(respuesta({ error: "Solo IT puede hacer esto." }, 403));
    render(<AltaEquipo sesion={SESION} />);
    await darDeAlta("Portátil 07");
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
  });

  it("enseña tal cual el nombre repetido y el nombre que falta", async () => {
    simular(respuesta({ error: "Ya hay un equipo con ese nombre" }, 409));
    render(<AltaEquipo sesion={SESION} />);
    await darDeAlta(" portátil 07 ");
    expect((await screen.findByRole("alert")).textContent).toBe("Ya hay un equipo con ese nombre");
    cleanup();

    simular(respuesta({ error: "Falta el nombre del equipo" }, 400));
    render(<AltaEquipo sesion={SESION} />);
    await darDeAlta("");
    expect((await screen.findByRole("alert")).textContent).toBe("Falta el nombre del equipo");
  });

  it("a quien no es de IT no le enseña el formulario, sino el mensaje de la API", async () => {
    const fetch = simular(respuesta({}, 500), respuesta({ error: "Solo IT puede hacer esto." }, 403));
    render(<AltaEquipo sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Solo IT puede hacer esto.");
    expect(screen.queryByRole("form", { name: "Dar de alta un equipo" })).toBeNull();
    expect(fetch).toHaveBeenCalledWith("/api/prestamos/vencidos", { method: "GET", headers: { authorization: "Bearer token-de-it" } });
  });

  it("lleva las marcas del contrato de pantallas", async () => {
    simular(respuesta({}, 500));
    render(<AltaEquipo sesion={SESION} />);
    const formulario = await screen.findByRole("form", { name: "Dar de alta un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("equipos.crearEquipo");
    expect(formulario.closest("[data-operacion='prestamos.listarVencidos']")).not.toBeNull();
    expect(screen.getByLabelText("Nombre del equipo").getAttribute("name")).toBe("nombre");
  });
});

describe("pantallas del contexto equipos", () => {
  it("la de alta solo la ve quien puede leer los préstamos vencidos", async () => {
    const [alta] = pantallas;
    expect(alta?.id).toBe("equipos-alta");
    simular(respuesta({}), respuesta({ error: "Solo IT puede hacer esto." }, 403));
    expect(await alta?.visible?.(SESION)).toBe(false);
    simular(respuesta({}), respuesta([]));
    expect(await alta?.visible?.(SESION)).toBe(true);
  });
});
