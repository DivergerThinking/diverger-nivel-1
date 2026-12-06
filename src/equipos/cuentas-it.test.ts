import { afterEach, describe, expect, it, vi } from "vitest";
import { correosDeIT, esCuentaDeIT } from "./index.js";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("cuentas de IT", () => {
  it("reconoce cualquiera de los correos de la lista", () => {
    const lista = "it@empresa.com,inventario@empresa.com";
    expect(esCuentaDeIT("inventario@empresa.com", lista)).toBe(true);
    expect(esCuentaDeIT("it@empresa.com", lista)).toBe(true);
  });

  it("no distingue mayúsculas ni espacios", () => {
    expect(esCuentaDeIT("IT@Empresa.com", "it@empresa.com")).toBe(true);
    expect(esCuentaDeIT("it@empresa.com", " IT@EMPRESA.COM , otro@empresa.com ")).toBe(true);
  });

  it("rechaza a cualquier otra cuenta", () => {
    expect(esCuentaDeIT("ana.perez@empresa.com", "it@empresa.com")).toBe(false);
  });

  it("sin lista o con la lista vacía no hay cuentas de IT", () => {
    expect(esCuentaDeIT("it@empresa.com", "")).toBe(false);
    expect(correosDeIT("").size).toBe(0);
  });

  it("lee CORREOS_IT del entorno cuando no se le pasa la lista", () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    expect(esCuentaDeIT("it@empresa.com")).toBe(true);
    expect(esCuentaDeIT("ana.perez@empresa.com")).toBe(false);
    vi.stubEnv("CORREOS_IT", "");
    expect(esCuentaDeIT("it@empresa.com")).toBe(false);
  });
});
