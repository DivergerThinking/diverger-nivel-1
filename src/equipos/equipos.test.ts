import { describe, expect, it } from "vitest";
import { almacenEnMemoria } from "../../lib/datos.js";
import { crearEquipo, listarEquipos, normalizarNombre, obtenerEquipo } from "./equipos.js";

describe("normalizarNombre", () => {
  it("quita los espacios extremos y pasa a minúsculas", () => {
    expect(normalizarNombre("  Portátil 07 ")).toBe("portátil 07");
  });
});

describe("crearEquipo", () => {
  it("guarda el nombre sin espacios extremos y se puede leer", async () => {
    const almacen = almacenEnMemoria();
    const alta = await crearEquipo(almacen, "  Portátil 07 ");
    expect(alta.ok).toBe(true);
    if (!alta.ok) return;
    expect(alta.equipo.nombre).toBe("Portátil 07");
    expect(await obtenerEquipo(almacen, alta.equipo.id)).toEqual(alta.equipo);
    expect(await listarEquipos(almacen)).toEqual([alta.equipo]);
  });

  it("rechaza un nombre repetido sin distinguir mayúsculas ni espacios", async () => {
    const almacen = almacenEnMemoria();
    await crearEquipo(almacen, "Portátil 07");
    expect(await crearEquipo(almacen, " portátil 07 ")).toEqual({ ok: false, motivo: "nombre-repetido" });
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("con dos altas simultáneas del mismo nombre, solo una sale bien", async () => {
    const almacen = almacenEnMemoria();
    const [primera, segunda] = await Promise.all([crearEquipo(almacen, "Monitor 03"), crearEquipo(almacen, "Monitor 03")]);
    expect(primera.ok === segunda.ok).toBe(false);
    const equipos = await listarEquipos(almacen);
    expect(equipos.map((equipo) => equipo.nombre)).toEqual(["Monitor 03"]);
  });
});

describe("obtenerEquipo", () => {
  it("devuelve undefined si el equipo no existe", async () => {
    expect(await obtenerEquipo(almacenEnMemoria(), "no-existe")).toBeUndefined();
  });
});
