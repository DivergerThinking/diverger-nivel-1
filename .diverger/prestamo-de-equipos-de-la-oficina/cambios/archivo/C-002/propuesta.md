# C-002. Días de retraso en los préstamos vencidos

## Petición

> Quiero cambiar la historia HU-CON-01, la de los préstamos vencidos, que ya está construida: la pantalla de préstamos vencidos tiene que decir también cuántos días de retraso lleva cada préstamo, en días naturales desde su fecha de devolución hasta hoy en Madrid. No es una historia nueva: es la misma lista, y sus criterios tienen que recogerlo. La API no cambia, porque la usa el inventario de IT, y lo que ya muestra la lista y su orden siguen igual.

## Qué cambia y por qué

Hoy la pantalla enseña la fecha de devolución de cada préstamo vencido, y quien la consulta tiene que calcular el retraso. Con el cambio, cada préstamo dice también cuántos días lleva.

La API no cambia, así que el cálculo lo hace la pantalla a partir de la `devolucion` que ya recibe. Cuenta días del calendario de Madrid, no horas:

| Fecha de devolución | Hoy en Madrid | Días de retraso |
|---|---|---|
| 2026-12-25 | 2026-12-26 | 1 |
| 2026-12-20 | 2026-12-26 | 6 |
| 2026-12-10 | 2026-12-26 | 16 |
| 2026-10-24 | 2026-10-26, tras el cambio de hora | 2 |

Un préstamo que vence hoy sigue sin aparecer en la lista.

## Impacto

### Historias

| Historia | Título | Qué cambia |
|---|---|---|
| HU-CON-01 | Ver los préstamos vencidos | Objetivo, contexto, criterios de aceptación, notas y definición de hecho |

Los tres criterios que ya tenía quedan igual, palabra por palabra y en el mismo orden. Se añaden cuatro:

- **Criterio 4:** los días de retraso de cada préstamo, con el orden de siempre.
- **Criterio 5:** «hoy» es el día en Madrid aunque el navegador tenga otra hora.
- **Criterio 6:** el cambio de hora no altera la cuenta.
- **Criterio 7:** la respuesta de la API sigue con los mismos cuatro campos.

HU-CON-01 ya está publicada y construida. Al aplicar el cambio se regenera `tests/aceptacion/HU-CON-01.feature`, y hay que revisar sus pasos (`HU-CON-01.pasos.json`) y su tarea `HU-CON-01-prestamos`, que está terminada. Los criterios 4, 5 y 6 son de pantalla y la API no los puede comprobar: necesitan tests de la pantalla con un reloj fijo.

### Contextos y contratos

| Contexto | Qué cambia | Contrato |
|---|---|---|
| `prestamos` | `contexto.md`: la regla de los días de retraso | Sin cambios (1.1.0) |
| `equipos` | Nada | Sin cambios |

No hay ningún cambio incompatible.

### Qué hay que llevar a `spec/` aparte

Aplicar el cambio no copia lo siguiente; lo incorpora `/diverger-architect:design`:

- **Pantalla `prestamos-vencidos`** (`spec/contextos/prestamos/pantallas.md`), en «Qué enseña»: «los préstamos vencidos, del más antiguo al más reciente, con el `nombre` del equipo, la `persona`, la `devolucion` y los días de retraso, que calcula la pantalla».
- **Glosario** (`spec/glosario.md`): *Días de retraso*, «Días naturales desde la fecha de devolución de un préstamo vencido hasta hoy en Madrid», contexto `prestamos`, en el código `daysOverdue`.

## Supuestos

- [SUPUESTO] El retraso se muestra como un número en una columna propia, «Días de retraso», después de la devolución.
- [SUPUESTO] Solo cambia la pantalla de préstamos vencidos. «Mostrador de IT», «Historial de un equipo» y «Alta de equipos» también enseñan hoy una tabla de vencidos, y se quedan como están.
- [SUPUESTO] «Hoy» sale del reloj del navegador, pasado a la hora de Madrid, en el momento de cargar la lista. Si el reloj del ordenador está mal, la cuenta también lo estará; tomarlo del servidor exigiría cambiar la API.
- [SUPUESTO] La prioridad, la estimación y los puntos de la historia no cambian: son los de su construcción original y no incluyen este trabajo.

## Qué revisar primero

1. Si los días de retraso deben verse también en las otras tres pantallas con tabla de vencidos.
2. Si vale el reloj del navegador para saber qué día es hoy.
3. El nombre y el formato de la columna.
