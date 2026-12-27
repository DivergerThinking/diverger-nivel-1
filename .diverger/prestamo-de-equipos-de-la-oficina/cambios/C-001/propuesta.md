# C-001. Anular la reserva propia

## Petición

> Quiero que un empleado pueda anular su propia reserva mientras IT no le haya entregado el equipo. A veces pide un portátil, ya no lo necesita y tiene que escribir a IT para que lo libere. Al anularla, el equipo vuelve a estar disponible para los demás. Nadie puede anular la reserva de otra persona, y si el equipo ya se ha entregado no se puede anular. Tiene que poder hacerse desde la pantalla de equipos.

## Qué cambia y por qué

Hoy una reserva solo termina cuando IT entrega el equipo: si el empleado ya no lo necesita, el equipo sigue ocupado. El cambio añade una operación, `POST /api/equipos/{id}/anulacion`, sin cuerpo, y su acción en la pantalla de equipos.

| Situación | Respuesta |
|---|---|
| El equipo está reservado a quien lo anula | 200 con el equipo `disponible`, sin `persona` ni `devolucion` |
| Está reservado a otra persona | 403 «Solo puede anular la reserva quien la hizo» |
| Ya se ha entregado, o está disponible | 409 «El equipo no está reservado» |
| No existe el equipo | 404 «No existe el equipo» |
| Sin sesión | 401 «Inicia sesión con Google.» |

Primero se comprueba que el equipo existe, después que está reservado y por último de quién es la reserva. Todo ocurre en la misma transacción que ya usan las demás operaciones (ADR 0002), así que una anulación y una entrega simultáneas nunca salen bien las dos.

## Impacto

### Historias

| Historia | Título | Qué cambia |
|---|---|---|
| HU-SOL-03 | Anular mi reserva | Nueva, en la épica EP-02 y el contexto `prestamos` |

No se modifica ni se elimina ninguna historia, así que no hay que regenerar ningún `.feature` publicado.

### Contextos y contratos

| Contexto | Qué cambia | Contrato |
|---|---|---|
| `prestamos` | `contexto.md`: las reglas de la anulación y el borrado de la reserva anulada | 1.0.0 → 1.1.0, **compatible**: solo añade `prestamos.anularReserva` |
| `equipos` | Nada | Sin cambios |

La API que usa el inventario de IT (ADR 0001) conserva todas sus rutas, campos, códigos y mensajes. La ruta nueva no está en el anexo del cliente: lo amplía.

### Qué hay que llevar a `spec/` y al backlog aparte

Aplicar el cambio no copia lo siguiente. Lo de `spec/` lo incorpora `/diverger-architect:design`:

- **Pantalla `prestamos-equipos`** (`spec/contextos/prestamos/pantallas.md`):
  - Historias: añadir HU-SOL-03.
  - Operaciones: añadir HU-SOL-03 a `prestamos.listarEquipos`, y `prestamos.anularReserva` (`POST /api/equipos/{id}/anulacion`): HU-SOL-03.
  - Qué hace la persona: elige una de sus reservas y la anula; si falla, ve el mensaje de la API («Solo puede anular la reserva quien la hizo», «El equipo no está reservado» o «No existe el equipo»). Solo se le ofrecen las reservas a su nombre.
- **Glosario** (`spec/glosario.md`): *Anulación*, «Acción con la que quien reservó un equipo renuncia a él antes de la entrega; queda disponible», contexto `prestamos`, en el código `Cancellation`.
- **Manifiesto:** HU-SOL-03 entra en el contexto `prestamos` cuando se apruebe.

En `backlog.json` quedan tres textos que dicen lo contrario y que un cambio no puede tocar: el resumen de la iniciativa («Quedan fuera la anulación de solicitudes…»), la descripción de EP-02 («Deja fuera la anulación de solicitudes») y el supuesto que dice que la API no tiene operación para anular una reserva. Tampoco hay un requisito del catálogo para la anulación, por lo que HU-SOL-03 no cita ninguno.

## Supuestos

- [SUPUESTO] IT tampoco puede anular la reserva de otra persona: la petición dice «nadie». Una cuenta de IT sí anula una reserva propia.
- [SUPUESTO] La reserva anulada no aparece en el historial y se borra, porque el equipo no llegó a salir de IT. No queda registro de quién reservó y anuló. Enseñarla como «anulado» añadiría un valor de `estado` que el inventario de IT no conoce.
- [SUPUESTO] El texto del 403 es «Solo puede anular la reserva quien la hizo».
- [SUPUESTO] Si el equipo ya se ha entregado, el mensaje es «El equipo no está reservado», el mismo que ya usa la entrega.
- [SUPUESTO] Dos correos son el mismo aunque cambien las mayúsculas, como en las cuentas de IT.
- [SUPUESTO] Anular no pide motivo ni avisa a IT: la petición no lo menciona.
- [SUPUESTO] La prioridad (`must`) y la estimación (M, 4 horas, 3 puntos) siguen las de historias parecidas, como HU-PRE-02.

## Qué revisar primero

1. Si IT necesita ver las reservas anuladas en el historial. Es el supuesto que más cambia la solución: tocaría el contrato que usa el inventario.
2. Si IT debe poder liberar la reserva de alguien que no la recoge. Con este cambio sigue sin poder: solo le queda entregar el equipo y apuntar su devolución.
3. Los textos de los errores 403 y 409.
