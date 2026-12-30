import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { App } from "../App.js";
import type { Sesion } from "../pantallas.js";
import type { BotonDeGoogle } from "../sesion.js";
import { Equipos } from "./Equipos.js";
import { pantallas } from "./index.js";

const SESION: Sesion = { token: "token-de-luis", persona: { email: "luis.gomez@empresa.com", nombre: "Luis Gómez" } };

const EQUIPOS = [
  { id: "eq-7", nombre: "Portátil 07", estado: "disponible" },
  { id: "eq-2", nombre: "Proyector 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
];

function respuesta(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });
}

/** La API simulada: los equipos con GET /api/equipos y la solicitud con POST /api/equipos/{id}/solicitud. */
function simular(solicitud: () => Response) {
  const fetch = vi.fn((ruta: string) => Promise.resolve(ruta === "/api/equipos" ? respuesta(EQUIPOS) : solicitud()));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function pedir(devolucion: string) {
  fireEvent.change(screen.getByLabelText("Fecha de devolución"), { target: { value: devolucion } });
  fireEvent.submit(screen.getByRole("form", { name: "Pedir un equipo" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pantalla Equipos", () => {
  it("al abrirla lee los equipos con el token de la sesión y enseña su nombre, estado, persona y devolución", async () => {
    const fetch = vi.fn(() => Promise.resolve(respuesta(EQUIPOS)));
    vi.stubGlobal("fetch", fetch);
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Proyector 02")).toBeTruthy();
    expect(within(tabla).getByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("disponible")).toBeTruthy();
    expect(within(tabla).getByText("prestado")).toBeTruthy();
    expect(within(tabla).getByText("ana.perez@empresa.com")).toBeTruthy();
    expect(within(tabla).getByText("2099-11-20")).toBeTruthy();
    expect(tabla.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-luis" } });
  });

  it("enseña el reservado con su persona y su devolución, y el disponible sin persona ni devolución (HU-SOL-01, criterios 2 y 3)", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        respuesta([
          { id: "eq-7", nombre: "Portátil 07", estado: "disponible" },
          { id: "eq-8", nombre: "Portátil 08", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
        ]),
      ),
    );
    render(<Equipos sesion={SESION} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    const reservado = (await within(tabla).findByText("Portátil 08")).closest('[role="row"]');
    expect(reservado?.textContent).toContain("reservado");
    expect(reservado?.textContent).toContain("luis.gomez@empresa.com");
    expect(reservado?.textContent).toContain("2099-11-20");
    const disponible = within(tabla).getByText("Portátil 07").closest('[role="row"]');
    expect(disponible?.textContent).toContain("disponible");
    expect(disponible?.textContent).not.toContain("@");
    expect(disponible?.textContent).not.toContain("2099");
  });

  it("sin equipos lo dice, con la marca de la operación", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([])));
    render(<Equipos sesion={SESION} />);
    const vacia = await screen.findByText("Todavía no hay equipos.");
    expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
  });

  it("sin sesión válida enseña tal cual el 401 de la API", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta({ error: "Inicia sesión con Google." }, 401)));
    render(<Equipos sesion={SESION} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Inicia sesión con Google.");
    expect(screen.queryByRole("grid")).toBeNull();
  });

  it("pide el equipo disponible con la fecha de devolución y el token de la sesión, y lo enseña reservado a su nombre (HU-SOL-02, criterio 1)", async () => {
    const reservado = { id: "eq-7", nombre: "Portátil 07", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" };
    const fetch = simular(() => respuesta(reservado, 201));
    render(<Equipos sesion={SESION} />);
    const formulario = await screen.findByRole("form", { name: "Pedir un equipo" });
    expect(formulario.getAttribute("data-operacion")).toBe("prestamos.pedirEquipo");
    expect(screen.getByLabelText("Fecha de devolución").getAttribute("name")).toBe("devolucion");
    expect(document.querySelector<HTMLSelectElement>('select[name="id"]')?.value).toBe("eq-7");
    pedir("2099-11-20");
    expect((await screen.findByRole("status")).textContent).toBe("Portátil 07 queda reservado a tu nombre hasta el 2099-11-20. Recógelo en IT.");
    const fila = (await within(screen.getByRole("grid", { name: "Equipos" })).findByText("luis.gomez@empresa.com")).closest('[role="row"]');
    expect(fila?.textContent).toContain("Portátil 07");
    expect(fila?.textContent).toContain("reservado");
    expect(fila?.textContent).toContain("2099-11-20");
    expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-7/solicitud", {
      method: "POST",
      headers: { authorization: "Bearer token-de-luis", "content-type": "application/json" },
      body: JSON.stringify({ devolucion: "2099-11-20" }),
    });
  });

  it.each<[number, string]>([
    [400, "La fecha de devolución ya ha pasado"],
    [400, "La fecha de devolución no es válida"],
    [400, "Falta la fecha de devolución"],
    [409, "El equipo no está disponible"],
    [404, "No existe el equipo"],
  ])("si la solicitud falla con %i enseña tal cual «%s» (HU-SOL-02)", async (status, mensaje) => {
    simular(() => respuesta({ error: mensaje }, status));
    render(<Equipos sesion={SESION} />);
    await screen.findByRole("form", { name: "Pedir un equipo" });
    pedir("2026-12-20");
    expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("solo deja elegir los equipos disponibles y, sin ninguno, no deja pedir", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(respuesta([EQUIPOS[1]])));
    render(<Equipos sesion={SESION} />);
    await within(await screen.findByRole("grid", { name: "Equipos" })).findByText("Proyector 02");
    expect(document.querySelector('select[name="id"] option[value="eq-2"]')).toBeNull();
    expect(screen.getByRole("button", { name: "Pedir" }).hasAttribute("disabled")).toBe(true);
  });

  describe("anular mi reserva (HU-SOL-03)", () => {
    const RESERVAS = [
      { id: "eq-7", nombre: "Portátil 07", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
      { id: "eq-8", nombre: "Portátil 08", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ];

    function simularAnulacion(anulacion: () => Response) {
      const fetch = vi.fn((ruta: string) => Promise.resolve(ruta === "/api/equipos" ? respuesta(RESERVAS) : anulacion()));
      vi.stubGlobal("fetch", fetch);
      return fetch;
    }

    it("solo ofrece anular sus reservas: la del Portátil 07 sí y la del Portátil 08 de Ana no (criterio 3)", async () => {
      simularAnulacion(() => respuesta({}));
      render(<Equipos sesion={SESION} />);
      const formulario = await screen.findByRole("form", { name: "Anular mi reserva" });
      expect(formulario.getAttribute("data-operacion")).toBe("prestamos.anularReserva");
      await within(screen.getByRole("grid", { name: "Equipos" })).findByText("Portátil 08");
      expect(formulario.querySelector<HTMLSelectElement>('select[name="id"]')?.value).toBe("eq-7");
      expect(formulario.querySelector('option[value="eq-7"]')).not.toBeNull();
      expect(formulario.querySelector('option[value="eq-8"]')).toBeNull();
    });

    it("ofrece su reserva aunque el correo de la reserva cambie las mayúsculas", async () => {
      vi.stubGlobal("fetch", () =>
        Promise.resolve(respuesta([{ id: "eq-7", nombre: "Portátil 07", estado: "reservado", persona: "Luis.Gomez@Empresa.com", devolucion: "2099-11-20" }])),
      );
      render(<Equipos sesion={SESION} />);
      const formulario = await screen.findByRole("form", { name: "Anular mi reserva" });
      await within(screen.getByRole("grid", { name: "Equipos" })).findByText("Portátil 07");
      expect(formulario.querySelector('option[value="eq-7"]')).not.toBeNull();
    });

    it("anula el Portátil 07 con el token de la sesión y lo ve disponible en la lista (criterio 3)", async () => {
      const fetch = simularAnulacion(() => respuesta({ id: "eq-7", nombre: "Portátil 07", estado: "disponible" }));
      render(<Equipos sesion={SESION} />);
      const formulario = await screen.findByRole("form", { name: "Anular mi reserva" });
      await within(screen.getByRole("grid", { name: "Equipos" })).findByText("Portátil 07");
      fireEvent.submit(formulario);
      expect((await screen.findByRole("status")).textContent).toBe("Has anulado tu reserva: Portátil 07 queda disponible.");
      const fila = (await within(screen.getByRole("grid", { name: "Equipos" })).findByText("disponible")).closest('[role="row"]');
      expect(fila?.textContent).toContain("Portátil 07");
      expect(fila?.textContent).not.toContain("@");
      expect(fetch).toHaveBeenCalledWith("/api/equipos/eq-7/anulacion", { method: "POST", headers: { authorization: "Bearer token-de-luis" } });
      expect(formulario.querySelector('option[value="eq-7"]')).toBeNull();
    });

    it("sin reservas a su nombre no deja anular", async () => {
      vi.stubGlobal("fetch", () => Promise.resolve(respuesta([RESERVAS[1]])));
      render(<Equipos sesion={SESION} />);
      await within(await screen.findByRole("grid", { name: "Equipos" })).findByText("Portátil 08");
      expect(screen.getByRole("button", { name: "Anular" }).hasAttribute("disabled")).toBe(true);
    });

    it.each<[number, string]>([
      [403, "Solo puede anular la reserva quien la hizo"],
      [409, "El equipo no está reservado"],
      [404, "No existe el equipo"],
    ])("si la anulación falla con %i enseña tal cual «%s»", async (status, mensaje) => {
      simularAnulacion(() => respuesta({ error: mensaje }, status));
      render(<Equipos sesion={SESION} />);
      const formulario = await screen.findByRole("form", { name: "Anular mi reserva" });
      await within(screen.getByRole("grid", { name: "Equipos" })).findByText("Portátil 07");
      fireEvent.submit(formulario);
      expect((await screen.findByRole("alert")).textContent).toBe(mensaje);
      expect(screen.queryByRole("status")).toBeNull();
    });
  });

  describe("los disponibles primero (HU-SOL-01, cambio C-003)", () => {
    const ANA = { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" };
    const LUIS = { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" };

    /** La API simulada: los equipos por nombre con GET /api/equipos y el equipo cambiado con cualquier otra ruta. */
    function simularLista(equipos: unknown[], cambiado: unknown = {}) {
      const fetch = vi.fn((ruta: string) => Promise.resolve(respuesta(ruta === "/api/equipos" ? equipos : cambiado)));
      vi.stubGlobal("fetch", fetch);
      return fetch;
    }

    /** El nombre, el estado y la persona de cada fila de la tabla, en el orden en que se ven. */
    function filas() {
      return within(screen.getByRole("grid", { name: "Equipos" }))
        .getAllByRole("rowheader")
        .map((nombre) => {
          const celdas = within(nombre.closest<HTMLElement>('[role="row"]') ?? nombre).getAllByRole("gridcell");
          return [nombre.textContent, celdas[0]?.textContent, celdas[1]?.textContent];
        });
    }

    it("al abrirla enseña los disponibles y después los reservados y prestados, cada grupo por nombre (criterio 5)", async () => {
      simularLista([
        { id: "eq-3", nombre: "Monitor 03", estado: "prestado", ...ANA },
        { id: "eq-7", nombre: "Portátil 07", estado: "disponible" },
        { id: "eq-8", nombre: "Portátil 08", estado: "reservado", ...LUIS },
        { id: "eq-9", nombre: "Portátil 09", estado: "prestado", ...ANA },
        { id: "eq-2", nombre: "Proyector 02", estado: "disponible" },
      ]);
      render(<Equipos sesion={SESION} />);
      await waitFor(() => {
        expect(filas().map(([nombre]) => nombre)).toEqual(["Portátil 07", "Proyector 02", "Monitor 03", "Portátil 08", "Portátil 09"]);
      });
    });

    it("al pedir el Monitor 03 pasa detrás de los disponibles, sin volver a leer la lista (criterio 6)", async () => {
      const fetch = simularLista(
        [
          { id: "eq-3", nombre: "Monitor 03", estado: "disponible" },
          { id: "eq-8", nombre: "Portátil 08", estado: "prestado", ...ANA },
          { id: "eq-2", nombre: "Proyector 02", estado: "disponible" },
        ],
        { id: "eq-3", nombre: "Monitor 03", estado: "reservado", ...LUIS },
      );
      render(<Equipos sesion={SESION} />);
      await waitFor(() => {
        expect(filas().map(([nombre]) => nombre)).toEqual(["Monitor 03", "Proyector 02", "Portátil 08"]);
      });
      pedir("2099-11-20");
      await waitFor(() => {
        expect(filas()).toEqual([
          ["Proyector 02", "disponible", ""],
          ["Monitor 03", "reservado", "luis.gomez@empresa.com"],
          ["Portátil 08", "prestado", "ana.perez@empresa.com"],
        ]);
      });
      expect(fetch.mock.calls.map(([ruta]) => ruta)).toEqual(["/api/equipos", "/api/equipos/eq-3/solicitud"]);
    });

    it("al anular la reserva del Portátil 07 vuelve con los disponibles, sin volver a leer la lista (criterio 7)", async () => {
      const fetch = simularLista(
        [
          { id: "eq-3", nombre: "Monitor 03", estado: "prestado", ...ANA },
          { id: "eq-7", nombre: "Portátil 07", estado: "reservado", ...LUIS },
          { id: "eq-2", nombre: "Proyector 02", estado: "disponible" },
        ],
        { id: "eq-7", nombre: "Portátil 07", estado: "disponible" },
      );
      render(<Equipos sesion={SESION} />);
      await waitFor(() => {
        expect(filas().map(([nombre]) => nombre)).toEqual(["Proyector 02", "Monitor 03", "Portátil 07"]);
      });
      fireEvent.submit(screen.getByRole("form", { name: "Anular mi reserva" }));
      await waitFor(() => {
        expect(filas()).toEqual([
          ["Portátil 07", "disponible", ""],
          ["Proyector 02", "disponible", ""],
          ["Monitor 03", "prestado", "ana.perez@empresa.com"],
        ]);
      });
      expect(fetch.mock.calls.map(([ruta]) => ruta)).toEqual(["/api/equipos", "/api/equipos/eq-7/anulacion"]);
    });
  });

  describe("buscar por nombre (HU-SOL-04)", () => {
    const MONITOR_03 = { id: "eq-3", nombre: "Monitor 03", estado: "disponible" };
    const PORTATIL_07 = { id: "eq-7", nombre: "Portátil 07", estado: "disponible" };
    const DE_LUIS = { estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" };

    /** Abre la pantalla con esos equipos; cualquier otra ruta de la API responde el equipo cambiado. */
    async function abrir(equipos: unknown[],cambiado: unknown = {}) {
      const fetch = vi.fn((ruta: string) => Promise.resolve(respuesta(ruta === "/api/equipos" ? equipos : cambiado)));
      vi.stubGlobal("fetch", fetch);
      render(<Equipos sesion={SESION} />);
      await screen.findByLabelText("Buscar por nombre");
      return fetch;
    }

    function buscar(texto: string) {
      fireEvent.change(screen.getByLabelText("Buscar por nombre"), { target: { value: texto } });
    }

    /** Espera a que la lista tenga justo esos equipos, con su estado y en ese orden. */
    async function esperarLista(esperada: [string, string][]) {
      await waitFor(() => {
        const filas = within(screen.getByRole("grid", { name: "Equipos" }))
          .getAllByRole("rowheader")
          .map((nombre) => {
            const fila = nombre.closest<HTMLElement>('[role="row"]') ?? nombre;
            return [nombre.textContent, within(fila).getAllByRole("gridcell")[0]?.textContent];
          });
        expect(filas).toEqual(esperada);
      });
    }

    it("«monitor» deja solo los monitores, el disponible primero y cada uno con su estado (criterio 1)", async () => {
      await abrir([
        { ...MONITOR_03, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
        { id: "eq-4", nombre: "Monitor 04", estado: "disponible" },
        PORTATIL_07,
      ]);
      buscar("monitor");
      await esperarLista([
        ["Monitor 04", "disponible"],
        ["Monitor 03", "prestado"],
      ]);
    });

    it.each(["NITOR", "  monitor  "])("«%s» encuentra el Monitor 03: ni las mayúsculas ni los espacios de los extremos cuentan (criterio 2)", async (texto) => {
      await abrir([MONITOR_03, PORTATIL_07]);
      buscar(texto);
      await esperarLista([["Monitor 03", "disponible"]]);
    });

    it("al borrar lo escrito vuelven todos en su orden, sin volver a leer la lista (criterio 3)", async () => {
      const fetch = await abrir([MONITOR_03, PORTATIL_07]);
      buscar("monitor");
      await esperarLista([["Monitor 03", "disponible"]]);
      buscar("");
      await esperarLista([
        ["Monitor 03", "disponible"],
        ["Portátil 07", "disponible"],
      ]);
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it("al pedir el Monitor 03 la lista sigue filtrada y lo enseña reservado a su nombre, sin volver a leerla (criterio 4)", async () => {
      const fetch = await abrir([MONITOR_03, PORTATIL_07], { ...MONITOR_03, ...DE_LUIS });
      buscar("monitor");
      await esperarLista([["Monitor 03", "disponible"]]);
      pedir("2099-11-20");
      await esperarLista([["Monitor 03", "reservado"]]);
      expect(await within(screen.getByRole("grid", { name: "Equipos" })).findByText("luis.gomez@empresa.com")).toBeTruthy();
      expect(fetch.mock.calls.map(([ruta]) => ruta)).toEqual(["/api/equipos", "/api/equipos/eq-3/solicitud"]);
    });

    it("al anular una reserva la lista sigue filtrada", async () => {
      await abrir([{ ...MONITOR_03, ...DE_LUIS }, PORTATIL_07], MONITOR_03);
      buscar("monitor");
      await esperarLista([["Monitor 03", "reservado"]]);
      fireEvent.submit(screen.getByRole("form", { name: "Anular mi reserva" }));
      await esperarLista([["Monitor 03", "disponible"]]);
    });

    it.each(["proyector", "portatil"])("si ninguno coincide con «%s» lo dice y no enseña ningún equipo; las tildes cuentan (criterio 5)", async (texto) => {
      await abrir([MONITOR_03, PORTATIL_07]);
      buscar(texto);
      const vacia = await screen.findByText("Ningún equipo coincide con la búsqueda.");
      expect(vacia.getAttribute("data-operacion")).toBe("prestamos.listarEquipos");
      expect(screen.queryByRole("grid", { name: "Equipos" })).toBeNull();
    });

    it("sin equipos dados de alta sigue diciendo que todavía no hay equipos (criterio 6)", async () => {
      await abrir([]);
      buscar("monitor");
      expect(await screen.findByText("Todavía no hay equipos.")).toBeTruthy();
      expect(screen.queryByText("Ningún equipo coincide con la búsqueda.")).toBeNull();
    });
  });

  describe("mis equipos (HU-SOL-05)", () => {
    const LUIS = "luis.gomez@empresa.com";
    const NINGUNO = "No tienes ningún equipo reservado ni prestado.";
    const MONITOR_03 = { id: "eq-3", nombre: "Monitor 03", estado: "prestado", persona: LUIS, devolucion: "2099-11-20" };
    const PORTATIL_07 = { id: "eq-7", nombre: "Portátil 07", estado: "disponible" };
    const PORTATIL_09 = { id: "eq-9", nombre: "Portátil 09", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-05" };

    /** Abre la pantalla con esos equipos; cualquier otra ruta de la API responde el equipo cambiado. */
    function abrir(equipos: unknown[], cambiado: unknown = {}) {
      const fetch = vi.fn((ruta: string) => Promise.resolve(respuesta(ruta === "/api/equipos" ? equipos : cambiado)));
      vi.stubGlobal("fetch", fetch);
      render(<Equipos sesion={SESION} />);
      return fetch;
    }

    /** Espera a que «Mis equipos» tenga justo esas filas (nombre, estado y devolución), en ese orden. */
    async function esperarMisEquipos(esperada: [string, string, string][]) {
      await waitFor(() => {
        const filas = within(screen.getByRole("grid", { name: "Mis equipos" }))
          .getAllByRole("rowheader")
          .map((nombre) => {
            const fila = nombre.closest<HTMLElement>('[role="row"]') ?? nombre;
            return [nombre.textContent, ...within(fila).getAllByRole("gridcell").map((celda) => celda.textContent)];
          });
        expect(filas).toEqual(esperada);
      });
    }

    it("enseña solo los suyos, de la devolución más próxima a la más lejana, y siguen en la lista completa (criterio 1)", async () => {
      abrir([
        MONITOR_03,
        { id: "eq-8", nombre: "Portátil 08", estado: "reservado", persona: LUIS, devolucion: "2099-11-10" },
        PORTATIL_09,
        { id: "eq-2", nombre: "Proyector 02", estado: "disponible" },
      ]);
      await esperarMisEquipos([
        ["Portátil 08", "reservado", "2099-11-10"],
        ["Monitor 03", "prestado", "2099-11-20"],
      ]);
      const todos = screen.getByRole("grid", { name: "Equipos" });
      expect(await within(todos).findByText("Portátil 08")).toBeTruthy();
      expect(await within(todos).findByText("Monitor 03")).toBeTruthy();
    });

    it("enseña el prestado en el mostrador a su correo con otras mayúsculas (criterio 2)", async () => {
      abrir([{ ...MONITOR_03, persona: "Luis.Gomez@empresa.com" }]);
      await esperarMisEquipos([["Monitor 03", "prestado", "2099-11-20"]]);
    });

    it("con la misma devolución los ordena por nombre (criterio 3)", async () => {
      abrir([{ ...MONITOR_03, id: "eq-7", nombre: "Portátil 07" }, MONITOR_03]);
      await esperarMisEquipos([
        ["Monitor 03", "prestado", "2099-11-20"],
        ["Portátil 07", "prestado", "2099-11-20"],
      ]);
    });

    it("al pedir el Portátil 07 aparece en su sitio, sin volver a leer la lista (criterio 4)", async () => {
      const fetch = abrir([MONITOR_03, PORTATIL_07], { ...PORTATIL_07, estado: "reservado", persona: LUIS, devolucion: "2099-11-10" });
      await esperarMisEquipos([["Monitor 03", "prestado", "2099-11-20"]]);
      pedir("2099-11-10");
      await esperarMisEquipos([
        ["Portátil 07", "reservado", "2099-11-10"],
        ["Monitor 03", "prestado", "2099-11-20"],
      ]);
      expect(fetch.mock.calls.map(([ruta]) => ruta)).toEqual(["/api/equipos", "/api/equipos/eq-7/solicitud"]);
    });

    it("al anular su única reserva se queda sin equipos y lo dice, sin volver a leer la lista (criterio 5)", async () => {
      const fetch = abrir([{ ...PORTATIL_07, estado: "reservado", persona: LUIS, devolucion: "2099-11-20" }], PORTATIL_07);
      await esperarMisEquipos([["Portátil 07", "reservado", "2099-11-20"]]);
      expect(screen.queryByText(NINGUNO)).toBeNull();
      fireEvent.submit(screen.getByRole("form", { name: "Anular mi reserva" }));
      expect(await screen.findByText(NINGUNO)).toBeTruthy();
      expect(screen.queryByRole("grid", { name: "Mis equipos" })).toBeNull();
      expect(fetch.mock.calls.map(([ruta]) => ruta)).toEqual(["/api/equipos", "/api/equipos/eq-7/anulacion"]);
    });

    it("sin equipos a su nombre lo dice y el de Ana sigue en la lista completa (criterio 6)", async () => {
      abrir([PORTATIL_09]);
      expect(await screen.findByText(NINGUNO)).toBeTruthy();
      expect(screen.queryByRole("grid", { name: "Mis equipos" })).toBeNull();
      expect(await within(await screen.findByRole("grid", { name: "Equipos" })).findByText("Portátil 09")).toBeTruthy();
    });

    it("la búsqueda por nombre no la cambia", async () => {
      abrir([MONITOR_03, PORTATIL_07]);
      await esperarMisEquipos([["Monitor 03", "prestado", "2099-11-20"]]);
      fireEvent.change(screen.getByLabelText("Buscar por nombre"), { target: { value: "portátil" } });
      await waitFor(() => {
        expect(within(screen.getByRole("grid", { name: "Equipos" })).queryByText("Monitor 03")).toBeNull();
      });
      await esperarMisEquipos([["Monitor 03", "prestado", "2099-11-20"]]);
    });
  });

  it("la ve cualquier persona con la sesión iniciada", () => {
    const pantalla = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(pantalla).toBeDefined();
    expect(pantalla?.visible).toBeUndefined();
  });

  it("un empleado sin sesión entra con su cuenta de Google «luis.gomez@empresa.com» y ve la lista de equipos (HU-ACC-01, criterio 6)", async () => {
    const fetch = vi.fn((ruta: string) => {
      if (ruta === "/api/config") return Promise.resolve(respuesta({ googleClientId: "cliente" }));
      if (ruta === "/api/yo") return Promise.resolve(respuesta(SESION.persona));
      if (ruta === "/api/equipos") return Promise.resolve(respuesta(EQUIPOS));
      return Promise.resolve(respuesta({ error: "No existe." }, 404));
    });
    vi.stubGlobal("fetch", fetch);
    const boton: BotonDeGoogle = (_elemento, _clientId, alEntrar) => {
      alEntrar("token-de-luis");
      return Promise.resolve();
    };
    render(<App botonDeGoogle={boton} pantallas={pantallas} />);
    const tabla = await screen.findByRole("grid", { name: "Equipos" });
    expect(await within(tabla).findByText("Portátil 07")).toBeTruthy();
    expect(within(tabla).getByText("Proyector 02")).toBeTruthy();
    expect(screen.getByText("Hola, Luis Gómez")).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/equipos", { method: "GET", headers: { authorization: "Bearer token-de-luis" } });
  });
});
