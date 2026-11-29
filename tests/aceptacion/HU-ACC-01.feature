# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-01
Característica: Entrar con la cuenta de Google de la empresa
  Como empleado, quiero entrar en la aplicación con mi cuenta de Google de la empresa, para no tener que crear ni recordar otra contraseña.

  @HU-ACC-01-1 @positivo
  Escenario: HU-ACC-01 criterio 1 (positivo)
    Dado la empleada «lucia.gomez@empresa.com» sin sesión iniciada en la aplicación
    Cuando entra con su cuenta de Google de la empresa
    Entonces ve la lista de equipos y cada operación que hace queda a nombre de «lucia.gomez@empresa.com»

  @HU-ACC-01-2 @positivo
  Escenario: HU-ACC-01 criterio 2 (positivo)
    Dado la cuenta de IT «it@empresa.com» sin sesión iniciada en la aplicación
    Cuando entra con su cuenta de Google de la empresa
    Entonces ve la lista de equipos y cada operación que hace queda a nombre de «it@empresa.com»

  @HU-ACC-01-3 @negativo
  Escenario: HU-ACC-01 criterio 3 (negativo)
    Dado una petición a `GET /api/equipos` sin token
    Cuando llega a la aplicación
    Entonces recibe 401 con `{"error": "Inicia sesión con Google."}` y no recibe ningún equipo

  @HU-ACC-01-4 @negativo
  Escenario: HU-ACC-01 criterio 4 (negativo)
    Dado una petición a `GET /api/equipos` con un token de identidad de Google de «lucia.gomez@empresa.com» con el correo sin verificar
    Cuando llega a la aplicación
    Entonces recibe 401 con `{"error": "Inicia sesión con Google."}` y no recibe ningún equipo
