import { describe, expect, it } from "vitest";
import { almacenEnMemoria } from "../../lib/datos.js";
import { crearEquipo } from "./equipos.js";
import { esDeIT, listarEquipos, obtenerEquipo } from "./index.js";

describe("crearEquipo", () => {
  it("da de alta un equipo disponible con un id y su nombre", async () => {
    const almacen = almacenEnMemoria();
    const resultado = await crearEquipo(almacen, { nombre: "Portátil 07" });
    if (resultado.status !== 201) throw new Error(`el alta ha respondido ${resultado.status}`);
    expect(resultado.cuerpo.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(resultado.cuerpo).toEqual({ id: resultado.cuerpo.id, nombre: "Portátil 07", estado: "disponible" });
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("rechaza un nombre que solo cambia en mayúsculas o espacios, y deja un solo equipo", async () => {
    const almacen = almacenEnMemoria();
    await crearEquipo(almacen, { nombre: "Portátil 07" });
    const repetido = await crearEquipo(almacen, { nombre: " portátil 07 " });
    expect(repetido).toEqual({ status: 409, cuerpo: { error: "Ya hay un equipo con ese nombre" } });
    expect((await listarEquipos(almacen)).map((e) => e.nombre)).toEqual(["Portátil 07"]);
  });

  it("con dos altas a la vez del mismo nombre, una sale bien y la otra recibe 409", async () => {
    const almacen = almacenEnMemoria();
    const resultados = await Promise.all([
      crearEquipo(almacen, { nombre: "Monitor 12" }),
      crearEquipo(almacen, { nombre: "MONITOR 12" }),
    ]);
    expect(resultados.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it.each([
    ["el nombre vacío", { nombre: "" }],
    ["un nombre con solo espacios", { nombre: "   " }],
    ["un cuerpo sin nombre", {}],
    ["un nombre que no es texto", { nombre: 7 }],
    ["sin cuerpo", undefined],
    ["un cuerpo que no es un objeto", "Portátil 07"],
  ])("con %s responde 400 y no crea ningún equipo", async (_caso, cuerpo) => {
    const almacen = almacenEnMemoria();
    expect(await crearEquipo(almacen, cuerpo)).toEqual({ status: 400, cuerpo: { error: "Falta el nombre del equipo" } });
    expect(await listarEquipos(almacen)).toEqual([]);
  });
});

describe("listarEquipos y obtenerEquipo", () => {
  it("dan los equipos dados de alta con id y nombre", async () => {
    const almacen = almacenEnMemoria();
    const alta = await crearEquipo(almacen, { nombre: "Proyector 03" });
    if (alta.status !== 201) throw new Error("el alta tenía que salir bien");
    const equipo = { id: alta.cuerpo.id, nombre: "Proyector 03" };
    expect(await listarEquipos(almacen)).toEqual([equipo]);
    expect(await obtenerEquipo(almacen, alta.cuerpo.id)).toEqual(equipo);
  });

  it("obtenerEquipo responde undefined si el equipo no existe o el id no es un UUID", async () => {
    const almacen = almacenEnMemoria();
    expect(await obtenerEquipo(almacen, "no-existe")).toBeUndefined();
    expect(await obtenerEquipo(almacen, "6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f")).toBeUndefined();
  });
});

describe("esDeIT", () => {
  it("reconoce un correo de la lista, sin distinguir mayúsculas ni espacios alrededor de las comas", () => {
    const lista = "marta.ruiz@empresa.com, Pablo.Gil@empresa.com";
    expect(esDeIT("marta.ruiz@empresa.com", lista)).toBe(true);
    expect(esDeIT("pablo.gil@empresa.com", lista)).toBe(true);
    expect(esDeIT("MARTA.RUIZ@empresa.com", lista)).toBe(true);
  });

  it("no reconoce un correo fuera de la lista", () => {
    expect(esDeIT("luis.gomez@empresa.com", "marta.ruiz@empresa.com")).toBe(false);
  });

  it("sin la variable o con ella vacía, nadie es de IT", () => {
    expect(esDeIT("marta.ruiz@empresa.com", undefined)).toBe(false);
    expect(esDeIT("marta.ruiz@empresa.com", "")).toBe(false);
    expect(esDeIT("", "marta.ruiz@empresa.com,")).toBe(false);
  });
});
