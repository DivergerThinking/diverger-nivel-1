import { describe, expect, it } from "vitest";
import { esDeIT } from "./it.js";

describe("esDeIT", () => {
  const lista = "demo-it@diverger.ai, it@empresa.com";

  it("reconoce a quien está en la lista, sin distinguir mayúsculas ni espacios", () => {
    expect(esDeIT("demo-it@diverger.ai", lista)).toBe(true);
    expect(esDeIT(" IT@Empresa.com ", lista)).toBe(true);
  });

  it("no reconoce a quien no está en la lista", () => {
    expect(esDeIT("ana.perez@empresa.com", lista)).toBe(false);
  });

  it("sin lista, nadie es de IT", () => {
    expect(esDeIT("it@empresa.com", "")).toBe(false);
  });
});
