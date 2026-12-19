import { afterEach, describe, expect, it, vi } from "vitest";
import { esCuentaDeIT } from "./index.js";

const CORREOS_IT = "it@empresa.com,Soporte@empresa.com";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("esCuentaDeIT (HU-ACC-02)", () => {
  it("reconoce las cuentas de CORREOS_IT sin distinguir mayúsculas", () => {
    expect(esCuentaDeIT("soporte@empresa.com", CORREOS_IT)).toBe(true);
    expect(esCuentaDeIT("IT@Empresa.com", CORREOS_IT)).toBe(true);
  });

  it("ignora los espacios alrededor de cada correo de la lista", () => {
    expect(esCuentaDeIT("soporte@empresa.com", " it@empresa.com , soporte@empresa.com ")).toBe(true);
  });

  it("no reconoce a una empleada que no está en CORREOS_IT", () => {
    expect(esCuentaDeIT("ana.perez@empresa.com", CORREOS_IT)).toBe(false);
  });

  it("sin correo o sin CORREOS_IT nadie es de IT", () => {
    expect(esCuentaDeIT(null, CORREOS_IT)).toBe(false);
    expect(esCuentaDeIT("", CORREOS_IT)).toBe(false);
    expect(esCuentaDeIT("it@empresa.com", "")).toBe(false);
    expect(esCuentaDeIT("it@empresa.com", undefined)).toBe(false);
  });

  it("por defecto lee la variable de entorno CORREOS_IT", () => {
    vi.stubEnv("CORREOS_IT", CORREOS_IT);
    expect(esCuentaDeIT("soporte@empresa.com")).toBe(true);
    expect(esCuentaDeIT("ana.perez@empresa.com")).toBe(false);
  });
});
