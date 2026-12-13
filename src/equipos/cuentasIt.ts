// Cuentas de IT (HU-ACC-02): las de la variable de entorno CORREOS_IT, separadas por comas y sin distinguir
// mayúsculas. Se leen en cada petición, de la configuración del despliegue, nunca del código.

/** El mensaje de la API fijada cuando una cuenta que no es de IT intenta una operación «Solo IT». */
export const SOLO_IT = "Solo IT puede hacer esto.";

/** Las cuentas de IT de un valor como el de CORREOS_IT, en minúsculas y sin espacios. */
export function cuentasDeIt(valor: string | undefined): Set<string> {
  return new Set(
    (valor ?? "")
      .split(",")
      .map((correo) => correo.trim().toLowerCase())
      .filter((correo) => correo !== ""),
  );
}

/** Si el correo es de una cuenta de IT; por defecto, según la variable de entorno CORREOS_IT. */
export function esCuentaDeIt(correo: string | undefined, valor: string | undefined = process.env.CORREOS_IT): boolean {
  if (!correo) return false;
  return cuentasDeIt(valor).has(correo.trim().toLowerCase());
}
