# C-004. Buscar un equipo por su nombre

## Petición

> En la pantalla «Equipos», poder escribir una parte del nombre para que la lista muestre solo los equipos cuyo nombre la contiene, sin distinguir mayúsculas de minúsculas, y ver un aviso cuando ninguno coincida (issue #1508)

Es el resumen de la issue #1508 con el que se pidió el cambio.

## Qué cambia y por qué

Ya hay muchos equipos dados de alta y, para encontrar uno, hay que recorrer toda la lista. Con el cambio, la pantalla «Equipos» tiene un campo «Buscar por nombre»: al escribir «monitor», la lista se queda solo con los equipos que lo llevan en el nombre. Si no hay ninguno, la pantalla lo dice.

La pantalla ya recibe todos los equipos, así que los filtra ella. La API no cambia, porque la usa el inventario de IT. El orden tampoco: primero los disponibles y después los demás, cada grupo por nombre.

## Impacto

### Historias

| Historia | Título | Qué cambia |
|---|---|---|
| HU-SOL-04 | Buscar un equipo por su nombre | Nueva, en EP-02 |

No se modifica ni se quita ninguna historia, así que no hay que regenerar ningún `.feature` ya construido. HU-SOL-01, HU-SOL-02 y HU-SOL-03 usan la misma pantalla y sus criterios no cambian.

Todos los criterios de HU-SOL-04 son de pantalla y la API no los puede comprobar: necesitan tests de la pantalla.

### Contextos y contratos

| Contexto | Qué cambia | Contrato |
|---|---|---|
| `prestamos` | Solo la pantalla `prestamos-equipos`; `contexto.md` no cambia | Sin cambios (1.1.0) |
| `equipos` | Nada | Sin cambios (1.0.0) |

No hay ningún cambio incompatible.

### Qué hay que llevar a `spec/` aparte

Aplicar el cambio no copia lo siguiente; lo incorpora `/diverger-architect:design`:

- **Pantalla `prestamos-equipos`** (`spec/contextos/prestamos/pantallas.md`):
  - En «Historias» y en la operación `prestamos.listarEquipos`, añadir HU-SOL-04.
  - En «Qué hace la persona», añadir: «escribe una parte del nombre en «Buscar por nombre» y la lista se queda solo con los equipos que la contienen, sin distinguir mayúsculas; si no hay ninguno, ve «Ningún equipo coincide con la búsqueda.». Filtra la pantalla, no la API».

## Supuestos

- [SUPUESTO] La lista se filtra mientras se escribe, sin botón de buscar. Con el campo vacío salen todos.
- [SUPUESTO] Los espacios al principio y al final de lo escrito no cuentan, igual que al comprobar si un nombre está repetido.
- [SUPUESTO] Las tildes sí cuentan: «portatil» no encuentra el «Portátil 07». La petición solo habla de mayúsculas y minúsculas.
- [SUPUESTO] La búsqueda solo afecta a la lista. Los desplegables para pedir un equipo y para anular una reserva siguen mostrando todas sus opciones.
- [SUPUESTO] La búsqueda se mantiene después de pedir un equipo o anular una reserva.
- [SUPUESTO] Solo cambia la pantalla «Equipos». «Mostrador de IT» e «Historial de un equipo» siguen igual.
- [SUPUESTO] Los textos son «Buscar por nombre» y «Ningún equipo coincide con la búsqueda.». Si todavía no hay equipos, sigue saliendo «Todavía no hay equipos.».
- [SUPUESTO] La prioridad es `should` y la talla, S (2 horas, 2 puntos).
- [SUPUESTO] La historia cita RQ.001 (ver los equipos con su estado), porque facilita esa consulta; no hay un requisito propio de búsqueda.

## Qué revisar primero

1. Si «portatil», sin tilde, debe encontrar el «Portátil 07».
2. Si el desplegable para pedir un equipo también debe reducirse con la búsqueda.
3. Si IT necesita la misma búsqueda en «Mostrador de IT» y en «Historial de un equipo».
