// Cuentas de IT: los correos de la variable de entorno CORREOS_IT, separados por comas y sin distinguir mayúsculas.

/** Si el correo es de una cuenta de IT. Sin CORREOS_IT, nadie lo es. */
export function esDeIT(correo: string, valorCorreosIT: string | undefined): boolean {
  return (valorCorreosIT ?? "")
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .filter((c) => c !== "")
    .includes(correo.trim().toLowerCase());
}
