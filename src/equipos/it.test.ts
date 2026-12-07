import { afterEach, describe, expect, it, vi } from "vitest";
import { cuentasDeIT, esDeIT } from "./it.js";

describe("cuentas de IT (CORREOS_IT)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("lee las cuentas separadas por comas, sin espacios ni vacíos, en minúsculas", () => {
    expect(cuentasDeIT(" it@empresa.com, Inventario@empresa.com ,,")).toEqual(["it@empresa.com", "inventario@empresa.com"]);
  });

  it("sin la variable no hay ninguna cuenta de IT", () => {
    vi.stubEnv("CORREOS_IT", "");
    expect(cuentasDeIT()).toEqual([]);
    expect(esDeIT("it@empresa.com")).toBe(false);
  });

  it("reconoce a una cuenta de la lista, sin distinguir mayúsculas, y no a otra", () => {
    const variable = "it@empresa.com,inventario@empresa.com";
    expect(esDeIT("IT@empresa.com", variable)).toBe(true);
    expect(esDeIT("inventario@empresa.com", variable)).toBe(true);
    expect(esDeIT("ana.perez@empresa.com", variable)).toBe(false);
  });

  it("toma la lista de CORREOS_IT del entorno si no se le pasa otra", () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    expect(esDeIT("it@empresa.com")).toBe(true);
    expect(esDeIT("ana.perez@empresa.com")).toBe(false);
  });
});
