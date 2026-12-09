// Cuentas de IT (HU-ACC-02, RQ.013): los correos de la variable CORREOS_IT, separados por comas. La lista se fija en la
// configuración del despliegue, no en el código, y se compara sin distinguir mayúsculas. Se lee en cada petición.

/** Si el correo es de una cuenta de IT. Sin CORREOS_IT, ninguna lo es. */
export function esCuentaDeIT(email: string): boolean {
  const cuentas = (process.env.CORREOS_IT ?? "")
    .split(",")
    .map((cuenta) => cuenta.trim().toLowerCase())
    .filter((cuenta) => cuenta !== "");
  return cuentas.includes(email.trim().toLowerCase());
}
