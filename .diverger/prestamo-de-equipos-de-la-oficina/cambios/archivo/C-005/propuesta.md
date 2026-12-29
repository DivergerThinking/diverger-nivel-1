# C-005. Ver mis equipos y cuándo los devuelvo

## Petición

> Que un empleado pueda ver una lista solo con los equipos que tiene reservados o prestados a su nombre, con su fecha de devolución, ordenada de la devolución más próxima a la más lejana, y un aviso cuando no tenga ninguno (issue #1514)

Es el resumen de la issue #1514 con el que se pidió el cambio.

## Qué cambia y por qué

Hoy, para saber qué equipos tiene y cuándo los devuelve, un empleado busca su correo en la columna «Persona» de la lista completa. Con el cambio, la pantalla «Equipos» tiene además una lista «Mis equipos», solo con los que están a su nombre: `nombre`, `estado` y `devolucion`, empezando por el que hay que devolver antes. Si no tiene ninguno, la pantalla lo dice.

La pantalla ya recibe todos los equipos con su persona y su fecha, así que la lista la prepara ella. La API no cambia, porque la usa el inventario de IT. La lista completa tampoco cambia, ni su orden.

## Impacto

### Historias

| Historia | Título | Qué cambia |
|---|---|---|
| HU-SOL-05 | Ver mis equipos y cuándo los devuelvo | Nueva, en EP-02 |

No se modifica ni se quita ninguna historia, así que no hay que regenerar ningún `.feature` ya construido. HU-SOL-01, HU-SOL-02 y HU-SOL-03 usan la misma pantalla y sus criterios no cambian.

El id es HU-SOL-05 porque HU-SOL-04 es la historia de C-004 (buscar un equipo por su nombre), que está integrado y pendiente de aplicar. Los dos cambios tocan la misma pantalla: conviene aplicar C-004 antes y construir las dos historias en serie.

Todos los criterios de HU-SOL-05 son de pantalla y la API no los puede comprobar: necesitan tests de la pantalla.

### Contextos y contratos

| Contexto | Qué cambia | Contrato |
|---|---|---|
| `prestamos` | Solo la pantalla `prestamos-equipos`; `contexto.md` no cambia | Sin cambios (1.1.0) |
| `equipos` | Nada | Sin cambios (1.0.0) |

No hay ningún cambio incompatible.

### Qué hay que llevar a `spec/` aparte

Aplicar el cambio no copia lo siguiente; lo incorpora `/diverger-architect:design`:

- **Pantalla `prestamos-equipos`** (`spec/contextos/prestamos/pantallas.md`):
  - En «Historias» y en la operación `prestamos.listarEquipos`, añadir HU-SOL-05.
  - En «Qué enseña», añadir: «encima de la lista completa, «Mis equipos»: los equipos reservados o prestados cuya `persona` es el correo de la sesión, sin distinguir mayúsculas, con su `nombre`, su `estado` y su `devolucion`, de la devolución más próxima a la más lejana; si no hay ninguno, «No tienes ningún equipo reservado ni prestado.». La prepara la pantalla, no la API».

## Supuestos

- [SUPUESTO] «Mis equipos» es una lista propia dentro de la pantalla «Equipos», encima de la lista completa. No es una pantalla nueva ni un filtro.
- [SUPUESTO] Los equipos propios siguen saliendo también en la lista completa.
- [SUPUESTO] Con la misma fecha de devolución, se ordenan por nombre.
- [SUPUESTO] Un préstamo ya vencido sale el primero, por su fecha, sin ningún aviso especial.
- [SUPUESTO] El correo se compara sin distinguir mayúsculas, como al anular una reserva.
- [SUPUESTO] Si en el mostrador IT escribe otra cosa que no sea el correo (por ejemplo, un nombre), ese préstamo no sale en «Mis equipos»: la API acepta cualquier texto en `persona`.
- [SUPUESTO] La lista se actualiza al pedir un equipo o anular una reserva, sin recargar.
- [SUPUESTO] La búsqueda por nombre de C-004 no afecta a «Mis equipos».
- [SUPUESTO] Los textos son «Mis equipos» y «No tienes ningún equipo reservado ni prestado.».
- [SUPUESTO] La prioridad es `should` y la talla, S (2 horas, 2 puntos).
- [SUPUESTO] La historia cita RQ.001 (ver los equipos con su estado, quién los tiene y su devolución), porque facilita esa consulta; no hay un requisito propio.

## Qué revisar primero

1. Si IT escribe siempre el correo al prestar en el mostrador; si no, a esa persona le faltarán equipos en su lista.
2. Si «Mis equipos» debe ir en la pantalla «Equipos» o en una pantalla propia del menú.
3. Si un préstamo vencido debe destacarse en la lista.
