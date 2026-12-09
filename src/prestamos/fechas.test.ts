import { describe, expect, it } from "vitest";
import { esFechaReal } from "./fechas.js";

describe("esFechaReal", () => {
  it("acepta una fecha AAAA-MM-DD que existe", () => {
    expect(esFechaReal("2099-11-20")).toBe(true);
    expect(esFechaReal("2024-02-29")).toBe(true);
  });

  it("rechaza una fecha con la forma pero que no existe", () => {
    expect(esFechaReal("2026-02-30")).toBe(false);
    expect(esFechaReal("2023-02-29")).toBe(false);
    expect(esFechaReal("2026-13-01")).toBe(false);
  });

  it("rechaza un texto que no es AAAA-MM-DD", () => {
    expect(esFechaReal("")).toBe(false);
    expect(esFechaReal("20/11/2099")).toBe(false);
    expect(esFechaReal("2099-11-20T10:00")).toBe(false);
  });
});
