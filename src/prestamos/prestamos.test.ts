import { describe, expect, it } from "vitest";
import { hoyEnMadrid } from "./prestamos.js";

describe("hoyEnMadrid", () => {
  it("da el día de Madrid, que puede ser ya el siguiente en UTC", () => {
    // 2026-12-08 23:30 UTC son las 00:30 del 9 de diciembre en Madrid (CET, UTC+1).
    expect(hoyEnMadrid(new Date("2026-12-08T23:30:00Z"))).toBe("2026-12-09");
  });

  it("da el día de Madrid en horario de verano", () => {
    // 2026-07-01 22:30 UTC son las 00:30 del 2 de julio en Madrid (CEST, UTC+2).
    expect(hoyEnMadrid(new Date("2026-07-01T22:30:00Z"))).toBe("2026-07-02");
  });
});
