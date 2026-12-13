import { describe, expect, it } from "vitest";
import { almacenEnMemoria } from "../../lib/datos.js";
import { crearEquipo, ErrorDeEquipos, normalizarNombre } from "./equipos.js";
import { cuentasDeIt, esCuentaDeIt, listarEquipos, obtenerEquipo } from "./index.js";

async function error(promesa: Promise<unknown>): Promise<ErrorDeEquipos> {
  try {
    await promesa;
  } catch (motivo) {
    if (motivo instanceof ErrorDeEquipos) return motivo;
    throw motivo;
  }
  throw new Error("Se esperaba un error");
}

describe("cuentas de IT (HU-ACC-02)", () => {
  it("lee las cuentas de CORREOS_IT separadas por comas, sin espacios ni mayúsculas", () => {
    expect([...cuentasDeIt(" it@empresa.com , Inventario@Empresa.com,")]).toEqual(["it@empresa.com", "inventario@empresa.com"]);
    expect(cuentasDeIt(undefined).size).toBe(0);
  });

  it("dos correos son el mismo aunque cambien las mayúsculas", () => {
    expect(esCuentaDeIt("IT@Empresa.com", "it@empresa.com,inventario@empresa.com")).toBe(true);
    expect(esCuentaDeIt("inventario@empresa.com", "it@empresa.com,inventario@empresa.com")).toBe(true);
  });

  it("una cuenta que no está en CORREOS_IT, o sin CORREOS_IT, no es de IT", () => {
    expect(esCuentaDeIt("ana.perez@empresa.com", "it@empresa.com")).toBe(false);
    expect(esCuentaDeIt("it@empresa.com", "")).toBe(false);
    expect(esCuentaDeIt(undefined, "it@empresa.com")).toBe(false);
  });
});

describe("crearEquipo (HU-INV-01)", () => {
  it("da de alta un equipo disponible con su id y su nombre", async () => {
    const almacen = almacenEnMemoria();
    const equipo = await crearEquipo(almacen, "Portátil 07");
    expect(equipo).toEqual({ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" });
    expect(await obtenerEquipo(almacen, equipo.id)).toEqual({ id: equipo.id, nombre: "Portátil 07" });
  });

  it("rechaza un nombre repetido aunque cambien las mayúsculas o los espacios", async () => {
    const almacen = almacenEnMemoria();
    await crearEquipo(almacen, "Portátil 07");
    const fallo = await error(crearEquipo(almacen, " portátil 07 "));
    expect([fallo.status, fallo.message]).toEqual([409, "Ya hay un equipo con ese nombre"]);
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("de dos altas a la vez con el mismo nombre solo sale bien una (ADR 0002)", async () => {
    const almacen = almacenEnMemoria();
    const resultados = await Promise.allSettled([crearEquipo(almacen, "Portátil 07"), crearEquipo(almacen, "PORTÁTIL 07")]);
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("rechaza un nombre que falta o está vacío", async () => {
    const almacen = almacenEnMemoria();
    for (const nombre of [undefined, "", "   ", 7]) {
      const fallo = await error(crearEquipo(almacen, nombre));
      expect([fallo.status, fallo.message]).toEqual([400, "Falta el nombre del equipo"]);
    }
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("acepta nombres con barras o puntos, que no valen como id de documento", async () => {
    const almacen = almacenEnMemoria();
    await crearEquipo(almacen, "Cable USB-C/HDMI");
    await crearEquipo(almacen, ".");
    expect((await listarEquipos(almacen)).map((e) => e.nombre)).toEqual([".", "Cable USB-C/HDMI"]);
  });

  it("normaliza el nombre en minúsculas y sin espacios al principio ni al final", () => {
    expect(normalizarNombre("  Portátil 07 ")).toBe("portátil 07");
  });
});

describe("lo que leen los demás contextos", () => {
  it("listarEquipos devuelve los equipos por nombre, con su id y su nombre", async () => {
    const almacen = almacenEnMemoria();
    const monitor = await crearEquipo(almacen, "Monitor 02");
    const portatil = await crearEquipo(almacen, "Portátil 07");
    expect(await listarEquipos(almacen)).toEqual([
      { id: monitor.id, nombre: "Monitor 02" },
      { id: portatil.id, nombre: "Portátil 07" },
    ]);
  });

  it("listarEquipos sin equipos devuelve una lista vacía", async () => {
    expect(await listarEquipos(almacenEnMemoria())).toEqual([]);
  });

  it("obtenerEquipo de un id que no existe devuelve undefined", async () => {
    expect(await obtenerEquipo(almacenEnMemoria(), "no-existe")).toBeUndefined();
  });
});
