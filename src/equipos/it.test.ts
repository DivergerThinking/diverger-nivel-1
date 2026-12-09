import { describe, expect, it } from "vitest";
import { esDeIT } from "./it.js";

describe("esDeIT", () => {
  const lista = "it@empresa.com, demo-it@diverger.ai";

  it("reconoce a las cuentas de la lista de IT", () => {
    expect(esDeIT("demo-it@diverger.ai", lista)).toBe(true);
  });

  it("no distingue mayúsculas ni espacios en el correo", () => {
    expect(esDeIT(" IT@Empresa.com ", lista)).toBe(true);
  });

  it("responde no a una cuenta que no está en la lista", () => {
    expect(esDeIT("ana.perez@empresa.com", lista)).toBe(false);
  });

  it("sin lista, nadie es de IT", () => {
    expect(esDeIT("it@empresa.com", "")).toBe(false);
  });
});
