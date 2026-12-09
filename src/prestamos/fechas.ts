// Fechas de devolución como texto AAAA-MM-DD que existen (RQ.010): «2026-02-30» tiene la forma, pero no existe.

/** Si el texto es una fecha AAAA-MM-DD que existe en el calendario. */
export function esFechaReal(texto: string): boolean {
  const forma = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!forma) return false;
  const anio = Number(forma[1]);
  const mes = Number(forma[2]);
  const dia = Number(forma[3]);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}
