import { describe, expect, it } from "vitest";
import { esFechaReal, hoyEnMadrid } from "./fechas.js";

describe("esFechaReal", () => {
  it("admite una fecha AAAA-MM-DD que existe", () => {
    expect(esFechaReal("2099-11-20")).toBe(true);
    expect(esFechaReal("2096-02-29")).toBe(true);
  });

  it("rechaza una fecha que no existe en el calendario", () => {
    expect(esFechaReal("2026-02-30")).toBe(false);
    expect(esFechaReal("2099-02-29")).toBe(false);
    expect(esFechaReal("2099-13-01")).toBe(false);
  });

  it("rechaza otro formato", () => {
    expect(esFechaReal("20/11/2099")).toBe(false);
    expect(esFechaReal("2099-11-20T00:00:00Z")).toBe(false);
    expect(esFechaReal("")).toBe(false);
  });
});

describe("hoyEnMadrid", () => {
  it("es el día en Madrid, no en UTC", () => {
    // 23:30 UTC del 13 de diciembre ya es 14 de diciembre en Madrid (UTC+1 en invierno).
    expect(hoyEnMadrid(new Date("2026-12-13T23:30:00Z"))).toBe("2026-12-14");
    expect(hoyEnMadrid(new Date("2026-12-14T12:00:00Z"))).toBe("2026-12-14");
  });
});
