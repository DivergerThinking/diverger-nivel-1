const UN_DIA = 24 * 60 * 60 * 1000;

/** El día de ese momento en Madrid, como AAAA-MM-DD, tenga el navegador la hora que tenga. */
export function diaEnMadrid(momento: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(momento);
}

/**
 * Los días de retraso de un préstamo vencido: los días naturales desde su fecha de devolución (AAAA-MM-DD) hasta hoy
 * en Madrid. Cuenta días del calendario, no horas, así que el cambio de hora no la altera.
 */
export function diasDeRetraso(devolucion: string, ahora: Date): number {
  const hoy = Date.parse(`${diaEnMadrid(ahora)}T00:00:00Z`);
  const vence = Date.parse(`${devolucion}T00:00:00Z`);
  return Math.round((hoy - vence) / UN_DIA);
}
