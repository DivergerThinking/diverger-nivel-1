# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-03
Característica: Conectar el inventario de IT con una cuenta de servicio
  Como responsable del inventario de IT, quiero conectar el inventario a la aplicación con una cuenta de servicio, para tener el inventario al día con los préstamos sin que IT copie los datos a mano.

  @HU-ACC-03-1 @positivo
  Escenario: HU-ACC-03 criterio 1 (positivo)
    Dado la cuenta de servicio «inventario@empresa.iam.gserviceaccount.com» incluida en `CORREOS_IT` y con un token de identidad de Google emitido para el cliente OAuth de la aplicación
    Cuando envía `GET /api/prestamos/vencidos`
    Entonces recibe 200 con la lista de préstamos vencidos

  @HU-ACC-03-2 @positivo
  Escenario: HU-ACC-03 criterio 2 (positivo)
    Dado la misma cuenta de servicio y el equipo «Monitor 03» con estado `disponible`
    Cuando envía `POST /api/equipos/{id}/solicitud` de «Monitor 03» con `{"devolucion": "2099-11-20"}`
    Entonces recibe 201 con el equipo, `estado: "reservado"`, `persona: "inventario@empresa.iam.gserviceaccount.com"` y `devolucion: "2099-11-20"`

  @HU-ACC-03-3 @negativo
  Escenario: HU-ACC-03 criterio 3 (negativo)
    Dado la misma cuenta de servicio con un token de identidad de Google emitido para otro cliente OAuth
    Cuando envía `GET /api/equipos`
    Entonces recibe 401 con `{"error": "Inicia sesión con Google."}` y no recibe ningún equipo
