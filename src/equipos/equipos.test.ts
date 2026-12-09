import { describe, expect, it } from "vitest";
import { almacenEnMemoria } from "../../lib/datos.js";
import { darDeAlta, ErrorDeEquipos, listarEquipos, normalizarNombre, obtenerEquipo } from "./equipos.js";

describe("normalizarNombre", () => {
  it("quita los espacios de los extremos y pasa a minúsculas", () => {
    expect(normalizarNombre(" Portátil 07 ")).toBe("portátil 07");
  });
});

describe("darDeAlta", () => {
  it("da de alta el equipo con su nombre y lo deja disponible en la lista", async () => {
    const almacen = almacenEnMemoria();
    const equipo = await darDeAlta(almacen, "Portátil 07");
    expect(typeof equipo.id).toBe("string");
    expect(equipo.nombre).toBe("Portátil 07");
    expect(await listarEquipos(almacen)).toEqual([equipo]);
    expect(await obtenerEquipo(almacen, equipo.id)).toEqual(equipo);
  });

  it("guarda el nombre sin los espacios de los extremos", async () => {
    const equipo = await darDeAlta(almacenEnMemoria(), "  Monitor 02 ");
    expect(equipo.nombre).toBe("Monitor 02");
  });

  it("rechaza un nombre que solo tiene espacios con «Falta el nombre del equipo»", async () => {
    const error = await darDeAlta(almacenEnMemoria(), "   ").catch((motivo: unknown) => motivo);
    expect(error).toBeInstanceOf(ErrorDeEquipos);
    expect(error).toMatchObject({ status: 400, message: "Falta el nombre del equipo" });
  });

  it("rechaza un nombre repetido sin distinguir mayúsculas ni espacios con «Ya hay un equipo con ese nombre»", async () => {
    const almacen = almacenEnMemoria();
    await darDeAlta(almacen, "Portátil 07");
    const error = await darDeAlta(almacen, " portátil 07 ").catch((motivo: unknown) => motivo);
    expect(error).toMatchObject({ status: 409, message: "Ya hay un equipo con ese nombre" });
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("con dos altas simultáneas del mismo nombre, solo una se da de alta", async () => {
    const almacen = almacenEnMemoria();
    const resultados = await Promise.allSettled([darDeAlta(almacen, "Portátil 07"), darDeAlta(almacen, " portátil 07 ")]);
    expect(resultados.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });
});

describe("obtenerEquipo", () => {
  it("devuelve undefined si el equipo no existe", async () => {
    expect(await obtenerEquipo(almacenEnMemoria(), "no-existe")).toBeUndefined();
  });
});
