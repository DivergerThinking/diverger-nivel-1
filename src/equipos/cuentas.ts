// Cuentas de IT: los correos de la variable de entorno CORREOS_IT, separados por comas (HU-ACC-02). Lo usan este
// contexto y los que dependen de él, como prestamos, a través de index.ts.
import { cuentasDeLista } from "../../lib/auth.js";

/** El mensaje de la API cuando una cuenta que no es de IT intenta una operación de IT. */
export const SOLO_IT = "Solo IT puede hacer esto.";

/** Si el correo es de una cuenta de IT; dos correos son el mismo aunque cambien las mayúsculas o los espacios. */
export function esCuentaDeIT(email: string | null | undefined, correosIT: string | undefined = process.env.CORREOS_IT): boolean {
  const correo = (email ?? "").trim().toLowerCase();
  return correo !== "" && cuentasDeLista(correosIT).has(correo);
}
