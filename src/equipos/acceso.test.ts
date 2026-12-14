import { describe, expect, it } from "vitest";
import { esIT, SOLO_IT } from "./index.js";

describe("esIT (HU-ACC-02)", () => {
  it("reconoce una cuenta de CORREOS_IT sin distinguir mayúsculas", () => {
    expect(esIT("IT@Empresa.com", "it@empresa.com")).toBe(true);
  });

  it("admite varias cuentas separadas por comas, con espacios", () => {
    expect(esIT("soporte@empresa.com", "it@empresa.com, Soporte@empresa.com ")).toBe(true);
  });

  it("no reconoce a una empleada que no está en la lista", () => {
    expect(esIT("ana.perez@empresa.com", "it@empresa.com")).toBe(false);
  });

  it("sin lista o sin correo, nadie es de IT", () => {
    expect(esIT("it@empresa.com", undefined)).toBe(false);
    expect(esIT("it@empresa.com", "")).toBe(false);
    expect(esIT("", ",,")).toBe(false);
    expect(esIT(undefined, "it@empresa.com")).toBe(false);
  });

  it("el mensaje de rechazo es el del contrato", () => {
    expect(SOLO_IT).toBe("Solo IT puede hacer esto.");
  });
});
