# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-03
Característica: Conectar el inventario de IT a la API
  Como inventario de IT, quiero usar la API con mi cuenta de servicio, para trabajar con los mismos equipos y préstamos que la aplicación sin adaptarme a cambios en la API.

  @HU-ACC-03-1 @positivo
  Escenario: HU-ACC-03 criterio 1 (positivo)
    Dado la cuenta de servicio «inventario@empresa.iam.gserviceaccount.com», incluida en `CORREOS_IT` y con un token de identidad emitido para el cliente OAuth de la aplicación
    Cuando llama a `POST /api/equipos` con `{"nombre": "Portátil 20"}`
    Entonces recibe un 201 con los campos `id`, `nombre` con «Portátil 20» y `estado` con `disponible`

  @HU-ACC-03-2 @positivo
  Escenario: HU-ACC-03 criterio 2 (positivo)
    Dado la misma cuenta de servicio y el equipo «Portátil 21» en estado `disponible`
    Cuando llama a `POST /api/equipos/{id}/solicitud` de «Portátil 21» con `{"devolucion": "2099-11-20"}`
    Entonces recibe un 201 con el equipo en estado `reservado`, `persona` con «inventario@empresa.iam.gserviceaccount.com» y `devolucion` con «2099-11-20»

  @HU-ACC-03-3 @negativo
  Escenario: HU-ACC-03 criterio 3 (negativo)
    Dado la cuenta de servicio «otra@empresa.iam.gserviceaccount.com», que no está en `CORREOS_IT`, con un token de identidad emitido para el cliente OAuth de la aplicación
    Cuando llama a `POST /api/equipos` con `{"nombre": "Portátil 22"}`
    Entonces recibe un 403 con `{"error": "Solo IT puede hacer esto."}` y el equipo no se crea
