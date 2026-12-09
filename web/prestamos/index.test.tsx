import { describe, expect, it } from "vitest";
import { pantallas } from "./index.js";

describe("pantallas de préstamos", () => {
  it("la pantalla de equipos la ve cualquiera con la sesión iniciada", () => {
    const equipos = pantallas.find((p) => p.id === "prestamos-equipos");
    expect(equipos?.titulo).toBe("Equipos");
    expect(equipos?.visible).toBeUndefined();
  });
});
