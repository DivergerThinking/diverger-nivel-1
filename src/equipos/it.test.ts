import { afterEach, describe, expect, it, vi } from "vitest";
import { esCuentaDeIT } from "./it.js";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("esCuentaDeIT", () => {
  it("reconoce las cuentas de CORREOS_IT sin distinguir mayúsculas ni espacios", () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com, inventario@empresa.com");
    expect(esCuentaDeIT("IT@Empresa.com")).toBe(true);
    expect(esCuentaDeIT("inventario@empresa.com")).toBe(true);
  });

  it("no reconoce a quien no está en CORREOS_IT", () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    expect(esCuentaDeIT("luis.garcia@empresa.com")).toBe(false);
  });

  it("sin CORREOS_IT, ninguna cuenta es de IT", () => {
    vi.stubEnv("CORREOS_IT", "");
    expect(esCuentaDeIT("it@empresa.com")).toBe(false);
  });
});
