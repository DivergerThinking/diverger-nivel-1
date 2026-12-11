# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@EN-ACC-01
Característica: API exacta para el inventario de IT
  Como equipo, quiero exponer las rutas, cuerpos, códigos y mensajes de error exactamente como los fija el anexo de la petición, para que el inventario de IT no deje de funcionar por una diferencia en la API.

  @EN-ACC-01-1 @positivo
  Escenario: EN-ACC-01 criterio 1 (positivo)
    Dado la cuenta de servicio del inventario, incluida en CORREOS_IT
    Cuando llama a GET /api/equipos
    Entonces recibe 200 con cada equipo con id, nombre y estado, y persona y devolucion si está reservado o prestado

  @EN-ACC-01-2 @negativo
  Escenario: EN-ACC-01 criterio 2 (negativo)
    Dado la cuenta de servicio del inventario y ningún equipo con el id no-existe
    Cuando llama a POST /api/equipos/no-existe/solicitud con {"devolucion": "2099-11-20"}
    Entonces recibe 404 con el cuerpo {"error": "No existe el equipo"}
