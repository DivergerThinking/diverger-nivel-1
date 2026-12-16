# 0004. El permiso de IT se comprueba con una función del contexto equipos

- **Estado:** Propuesto
- **Fecha:** 16/12/2026
- **Contexto delimitado:** equipos y prestamos

## Contexto

Las cuentas de IT son las de la variable de entorno `CORREOS_IT`. Los dos contextos tienen operaciones que solo puede hacer IT y deben decidirlo igual: si cada uno interpretara la lista a su manera, una cuenta podría ser de IT en uno y no en el otro.

## Opciones

1. **`equipos` la exporta y `prestamos` la usa.** `prestamos` ya depende de `equipos`.
2. **Un contexto propio para el acceso.** Necesitaría una API pública que la del cliente no tiene y que nadie llamaría.
3. **Cada contexto lee la variable.** Repite la regla en dos sitios.

## Decisión

La opción 1: una sola función, `esDeIT`, que recibe un correo y responde si está en `CORREOS_IT`. Es la más simple y la regla vive en un solo lugar.

## Consecuencias

- Ningún correo de IT está en el código. Sin la variable, o con la variable vacía, nadie es de IT.
- El permiso se comprueba en el servidor, en cada operación de IT. Ocultar una pantalla no protege nada.
- La sesión la comprueba antes el servidor de la aplicación (`app/server.ts`), que responde 401 para todas las rutas.
- Si la aplicación llega a tener más roles, se revisa si el acceso merece un contexto propio.
