// Cuentas de IT: los correos de la variable de entorno CORREOS_IT, separados por comas (RQ.012, RQ.014).
// La lista sale del despliegue, no del código, y dos correos son el mismo aunque cambien las mayúsculas.

export const SOLO_IT = "Solo IT puede hacer esto.";

/** Los correos de la lista, sin espacios y en minúsculas; sin lista, ninguno. */
export function correosDeIT(lista: string | undefined = process.env.CORREOS_IT): Set<string> {
  return new Set(
    (lista ?? "")
      .split(",")
      .map((correo) => correo.trim().toLowerCase())
      .filter((correo) => correo !== ""),
  );
}

/** Si el correo es de una cuenta de IT. Lee CORREOS_IT en cada llamada, o la lista que se le pase. */
export function esCuentaDeIT(email: string, lista?: string): boolean {
  return correosDeIT(lista).has(email.trim().toLowerCase());
}
