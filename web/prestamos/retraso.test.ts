import { describe, expect, it } from "vitest";
import { diaEnMadrid, diasDeRetraso } from "./retraso.js";

// Relojes fijos: los tests no dependen del día en que se ejecutan.
const HOY_26_DE_DICIEMBRE = new Date("2026-12-26T10:00:00Z");

describe("días de retraso", () => {
  it("cuenta los días naturales desde la devolución hasta hoy en Madrid (HU-CON-01, criterio 4)", () => {
    expect(diasDeRetraso("2026-12-10", HOY_26_DE_DICIEMBRE)).toBe(16);
    expect(diasDeRetraso("2026-12-20", HOY_26_DE_DICIEMBRE)).toBe(6);
    expect(diasDeRetraso("2026-12-25", HOY_26_DE_DICIEMBRE)).toBe(1);
  });

  it("a las 23:30 UTC del 26 de diciembre en Madrid ya es 27 (HU-CON-01, criterio 5)", () => {
    const ahora = new Date("2026-12-26T23:30:00Z");
    expect(diaEnMadrid(ahora)).toBe("2026-12-27");
    expect(diasDeRetraso("2026-12-20", ahora)).toBe(7);
  });

  it("el cambio de hora no altera la cuenta (HU-CON-01, criterio 6)", () => {
    expect(diasDeRetraso("2026-10-24", new Date("2026-10-26T08:00:00Z"))).toBe(2);
    expect(diasDeRetraso("2026-10-24", new Date("2026-10-25T23:30:00Z"))).toBe(2);
  });

  it("cuenta también entre años", () => {
    expect(diasDeRetraso("2020-12-31", new Date("2021-01-01T12:00:00Z"))).toBe(1);
  });
});
