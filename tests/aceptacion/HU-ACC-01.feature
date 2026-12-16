# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-01
Característica: Entrar con la cuenta de Google
  Como empleado, quiero entrar en la aplicación con mi cuenta de Google de la empresa, para usar los préstamos sin crear ni recordar otra contraseña.

  @HU-ACC-01-1 @positivo
  Escenario: HU-ACC-01 criterio 1 (positivo)
    Dado el empleado «luis.gomez@empresa.com», con el correo verificado en Google y sin sesión iniciada en la aplicación
    Cuando inicia sesión con Google
    Entonces entra en la aplicación y ve su correo «luis.gomez@empresa.com»

  @HU-ACC-01-2 @negativo
  Escenario: HU-ACC-01 criterio 2 (negativo)
    Dado una persona sin sesión iniciada
    Cuando llama a `GET /api/equipos` sin token
    Entonces recibe un 401 con `{"error": "Inicia sesión con Google."}` y ningún dato de los equipos

  @HU-ACC-01-3 @negativo
  Escenario: HU-ACC-01 criterio 3 (negativo)
    Dado un token de identidad de Google emitido para el cliente OAuth de otra aplicación
    Cuando su titular llama a `GET /api/equipos` con ese token
    Entonces recibe un 401 con `{"error": "Inicia sesión con Google."}`

  @HU-ACC-01-4 @negativo
  Escenario: HU-ACC-01 criterio 4 (negativo)
    Dado un token de identidad de Google de «luis.gomez@empresa.com» con el correo sin verificar
    Cuando su titular llama a `GET /api/equipos` con ese token
    Entonces recibe un 401 con `{"error": "Inicia sesión con Google."}`
