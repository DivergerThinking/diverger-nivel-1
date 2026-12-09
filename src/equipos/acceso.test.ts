import { describe, expect, it } from "vitest";
import { correosDeIT, esDeIT } from "./acceso.js";

describe("cuentas de IT", () => {
  it("separa los correos por comas, sin espacios ni mayúsculas", () => {
    expect(correosDeIT(" IT@Empresa.com , inventario@empresa.com,")).toEqual(["it@empresa.com", "inventario@empresa.com"]);
  });

  it("reconoce a una cuenta de la lista sin distinguir mayúsculas", () => {
    expect(esDeIT("IT@Empresa.com", "it@empresa.com,inventario@empresa.com")).toBe(true);
    expect(esDeIT("inventario@empresa.com", "it@empresa.com,inventario@empresa.com")).toBe(true);
  });

  it("no reconoce a quien no está en la lista", () => {
    expect(esDeIT("ana.perez@empresa.com", "it@empresa.com")).toBe(false);
  });

  it("sin CORREOS_IT nadie es de IT", () => {
    expect(esDeIT("it@empresa.com", undefined)).toBe(false);
    expect(esDeIT("it@empresa.com", "")).toBe(false);
  });
});
