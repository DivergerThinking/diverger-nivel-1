// Operaciones reservadas a IT (HU-ACC-02): las cuentas de IT son las de la variable de entorno CORREOS_IT, fijada en
// el despliegue y separada por comas. Los correos se comparan sin distinguir mayúsculas.

export const SOLO_IT = "Solo IT puede hacer esto.";

/** Si el correo es de IT según la lista CORREOS_IT. Sin lista, nadie es de IT. */
export function esIT(email: string | undefined, correosIT: string | undefined): boolean {
  if (!email) return false;
  const buscado = email.trim().toLowerCase();
  return (correosIT ?? "")
    .split(",")
    .map((correo) => correo.trim().toLowerCase())
    .some((correo) => correo !== "" && correo === buscado);
}
