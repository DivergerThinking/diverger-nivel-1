# 0005. La lista de equipos con su estado la sirve prestamos

- **Estado:** Propuesto
- **Fecha:** 16/12/2026
- **Contexto delimitado:** prestamos

## Contexto

`GET /api/equipos` devuelve cada equipo con su estado y, si está reservado o prestado, con su persona y su fecha de devolución. El nombre es de `equipos` y todo lo demás, de `prestamos`. Un contexto solo escribe en sus colecciones y las dependencias no pueden formar un ciclo.

## Opciones

1. **La sirve `prestamos`.** Lee los equipos por el `index.ts` de `equipos` y les añade la situación que guarda.
2. **La sirve `equipos`.** Tendría que llamar a `prestamos`, que ya depende de él: un ciclo.
3. **`equipos` guarda también el estado.** Cada préstamo escribiría en los dos contextos, y sin transacciones entre contextos podrían no coincidir.
4. **Un solo contexto para todo.** Evita el reparto, pero mezcla lo que existe en la oficina con lo que pasa con ello, que tienen reglas distintas.

## Decisión

La opción 1. El estado tiene un único dueño, `prestamos`, y la dependencia va en un solo sentido.

## Consecuencias

- `POST /api/equipos` está en el contrato de `equipos` y `GET /api/equipos`, en el de `prestamos`.
- Un equipo sin situación guardada está disponible: dar de alta un equipo no escribe nada en `prestamos`.
- Las dos lecturas de la lista no son atómicas. Un cambio entre una y otra se ve en la siguiente consulta, y la transacción del ADR 0002 decide siempre quién se queda el equipo.
