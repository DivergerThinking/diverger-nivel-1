# C-003. Equipos disponibles primero en la lista

## Petición

> Quiero cambiar la historia HU-SOL-01, la de ver los equipos y su estado, que ya está construida: la pantalla de equipos tiene que mostrar primero los equipos disponibles y después los demás. Ahora salen todos por nombre y quien busca un equipo libre tiene que recorrer la lista entera. Dentro de cada grupo se mantiene el orden que ya tienen. No es una historia nueva: es la misma lista, y sus criterios tienen que recogerlo. La API no cambia, porque la usa el inventario de IT, y lo que enseña la lista sigue igual.

## Qué cambia y por qué

Hoy la pantalla enseña los equipos en el orden en que los devuelve la API, por nombre, y los libres quedan mezclados con los demás. Con el cambio, los disponibles salen primero.

La API no cambia, así que los ordena la pantalla con el `estado` que ya recibe. Dentro de cada grupo se mantiene el orden por nombre:

| Hoy | Con el cambio |
|---|---|
| Monitor 03, prestado | Portátil 07, disponible |
| Portátil 07, disponible | Proyector 02, disponible |
| Portátil 08, reservado | Monitor 03, prestado |
| Portátil 09, prestado | Portátil 08, reservado |
| Proyector 02, disponible | Portátil 09, prestado |

Las columnas y los datos de cada equipo son los mismos.

## Impacto

### Historias

| Historia | Título | Qué cambia |
|---|---|---|
| HU-SOL-01 | Ver los equipos y su estado | Objetivo, contexto, criterios de aceptación, notas y definición de hecho |

Los cuatro criterios que ya tenía quedan igual, palabra por palabra y en el mismo orden. Se añaden cuatro:

- **Criterio 5:** los disponibles primero y los demás después, cada grupo por nombre.
- **Criterio 6:** al pedir un equipo, pasa al segundo grupo sin recargar la pantalla.
- **Criterio 7:** al anular una reserva, el equipo vuelve al primer grupo sin recargar la pantalla.
- **Criterio 8:** la API sigue devolviendo los equipos por nombre.

HU-SOL-01 ya está publicada y construida. Al aplicar el cambio se regenera `tests/aceptacion/HU-SOL-01.feature`, y hay que revisar sus pasos (`HU-SOL-01.pasos.json`) y su tarea `HU-SOL-01-prestamos`, que está terminada. Los criterios 5, 6 y 7 son de pantalla y la API no los puede comprobar: necesitan tests de la pantalla.

HU-SOL-02 (pedir un equipo) y HU-SOL-03 (anular mi reserva) usan la misma pantalla. Sus criterios no cambian.

### Contextos y contratos

| Contexto | Qué cambia | Contrato |
|---|---|---|
| `prestamos` | Solo la pantalla `prestamos-equipos`; `contexto.md` no cambia | Sin cambios (1.1.0) |
| `equipos` | Nada | Sin cambios (1.0.0) |

No hay ningún cambio incompatible.

### Qué hay que llevar a `spec/` aparte

Aplicar el cambio no copia lo siguiente; lo incorpora `/diverger-architect:design`:

- **Pantalla `prestamos-equipos`** (`spec/contextos/prestamos/pantallas.md`), en «Qué enseña»: «la lista de equipos, primero los disponibles y después los demás, cada grupo por nombre, con su `nombre` y su `estado`; si está reservado o prestado, también su `persona` y su `devolucion`. El orden lo pone la pantalla».

## Supuestos

- [SUPUESTO] «Los demás» son un solo grupo: los reservados y los prestados salen mezclados, por nombre.
- [SUPUESTO] El orden se mantiene también después de pedir un equipo o anular una reserva: el equipo cambia de grupo en el momento, sin recargar.
- [SUPUESTO] Solo cambia la pantalla de equipos. «Mostrador de IT» e «Historial de un equipo» también enseñan la lista de equipos, y siguen por nombre.
- [SUPUESTO] No se añaden títulos ni separadores entre los grupos, porque lo que enseña la lista sigue igual.
- [SUPUESTO] La prioridad, la estimación y los puntos de la historia no cambian: son los de su construcción original y no incluyen este trabajo.

## Qué revisar primero

1. Si los reservados y los prestados deben ir mezclados por nombre o separados.
2. Si «Mostrador de IT» e «Historial de un equipo» deben seguir por nombre.
3. Si está bien que un equipo cambie de sitio en la lista nada más pedirlo o anular su reserva.
