// Quién es de IT: la lista de CORREOS_IT (separada por comas), no una lista en el código. Es el mismo criterio que
// src/equipos/it.ts; cada contexto lo tiene propio porque solo puede importar el index.ts de los demás.

/** Si el correo está en la lista de IT, sin distinguir mayúsculas ni espacios. Sin lista, nadie es de IT. */
export function esDeIT(email: string, correosIT = process.env.CORREOS_IT ?? ""): boolean {
  const lista = correosIT
    .split(",")
    .map((correo) => correo.trim().toLowerCase())
    .filter((correo) => correo !== "");
  return lista.includes(email.trim().toLowerCase());
}
