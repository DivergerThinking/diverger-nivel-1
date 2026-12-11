# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-01
Característica: Entrar con la cuenta de Google de la empresa
  Como empleado, quiero entrar en la aplicación con mi cuenta de Google de la empresa, para no tener que recordar otra contraseña y que cada operación quede a mi nombre.

  @HU-ACC-01-1 @positivo
  Escenario: HU-ACC-01 criterio 1 (positivo)
    Dado un empleado con la cuenta verificada ana.perez@empresa.com
    Cuando pide la lista de equipos con su token de Google
    Entonces recibe 200 con la lista y la operación se atribuye a ana.perez@empresa.com

  @HU-ACC-01-2 @negativo
  Escenario: HU-ACC-01 criterio 2 (negativo)
    Dado una petición sin token
    Cuando pide la lista de equipos
    Entonces recibe 401 con {"error": "Inicia sesión con Google."}

  @HU-ACC-01-3 @negativo
  Escenario: HU-ACC-01 criterio 3 (negativo)
    Dado un token de Google emitido para otro cliente OAuth
    Cuando pide la lista de equipos
    Entonces recibe 401 con {"error": "Inicia sesión con Google."}
