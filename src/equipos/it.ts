// Las cuentas de IT, fijadas en la variable CORREOS_IT del despliegue (RQ.013): solo ellas hacen las operaciones de IT.
// La lista no está en el código; se lee en cada petición para que el despliegue la cambie sin tocar nada más.

/** Las cuentas de IT de CORREOS_IT: separadas por comas, sin espacios sobrantes y en minúsculas. */
export function cuentasDeIT(variable: string = process.env.CORREOS_IT ?? ""): string[] {
  return variable
    .split(",")
    .map((cuenta) => cuenta.trim().toLowerCase())
    .filter((cuenta) => cuenta !== "");
}

/** Si el correo es de una cuenta de IT. Sin distinguir mayúsculas: el correo que da Google puede venir en otro caso. */
export function esDeIT(email: string, variable?: string): boolean {
  return cuentasDeIT(variable).includes(email.trim().toLowerCase());
}
