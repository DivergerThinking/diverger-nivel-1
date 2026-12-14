// Fechas de devolución: texto AAAA-MM-DD que existe en el calendario. «Hoy» es el día en Madrid.

/** Si el texto es una fecha AAAA-MM-DD que existe en el calendario (2026-02-30 no existe). */
export function esFechaReal(texto: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

const DIA_EN_MADRID = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" });

/** El día de ese instante en Madrid, como AAAA-MM-DD. */
export function hoyEnMadrid(ahora: Date): string {
  return DIA_EN_MADRID.format(ahora);
}
