// Cuentas de IT (HU-ACC-02, RQ.013): los correos de la variable CORREOS_IT, separados por comas. La lista se fija en la
// configuración del despliegue, no en el código, y se compara sin distinguir mayúsculas. Se lee en cada petición.
// Es la misma comprobación que la de src/equipos/it.ts: un contexto no importa los ficheros internos de otro.
import type { FastifyReply, FastifyRequest } from "fastify";

/** Si el correo es de una cuenta de IT. Sin CORREOS_IT, ninguna lo es. */
export function esCuentaDeIT(email: string): boolean {
  const cuentas = (process.env.CORREOS_IT ?? "")
    .split(",")
    .map((cuenta) => cuenta.trim().toLowerCase())
    .filter((cuenta) => cuenta !== "");
  return cuentas.includes(email.trim().toLowerCase());
}

/** Guardia de las rutas de IT: responde 403 si la persona de la petición no es de IT. Se usa como preHandler. */
export async function soloIT(request: FastifyRequest, reply: FastifyReply) {
  if (!request.persona || !esCuentaDeIT(request.persona.email)) {
    return reply.code(403).send({ error: "Solo IT puede hacer esto." });
  }
}
