// Cuentas de IT (HU-ACC-02): los correos de la variable de entorno CORREOS_IT, fijada en la configuración del
// despliegue, separados por comas. Se comparan sin distinguir mayúsculas ni espacios alrededor (ADR 0001).

export const SOLO_IT = "Solo IT puede hacer esto.";

/** Si el correo es de una cuenta de IT según la lista de CORREOS_IT. Sin lista, nadie es de IT. */
export function esCuentaDeIT(correo: string, correosIt: string | undefined): boolean {
  const buscado = correo.trim().toLowerCase();
  if (!buscado) return false;
  return (correosIt ?? "")
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .some((c) => c === buscado);
}
