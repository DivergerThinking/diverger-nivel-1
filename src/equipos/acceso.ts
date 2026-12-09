// Cuentas de IT: los correos de la variable de entorno CORREOS_IT, separados por comas y sin distinguir mayúsculas.

/** Los correos de IT de un valor de CORREOS_IT, en minúsculas y sin los vacíos. */
export function correosDeIT(valor: string | undefined): string[] {
  return (valor ?? "")
    .split(",")
    .map((correo) => correo.trim().toLowerCase())
    .filter((correo) => correo !== "");
}

/** Si el correo es de una cuenta de IT. Sin CORREOS_IT, nadie lo es. */
export function esDeIT(correo: string, valorCorreosIT: string | undefined): boolean {
  return correosDeIT(valorCorreosIT).includes(correo.trim().toLowerCase());
}
