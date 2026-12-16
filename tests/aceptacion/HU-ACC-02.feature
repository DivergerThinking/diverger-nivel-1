# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Fijar las cuentas de IT en la configuración
  Como responsable de IT, quiero fijar en la configuración del despliegue qué cuentas son de IT, para que ninguna cuenta de fuera de la lista pueda hacer lo que solo le toca a IT.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado la variable `CORREOS_IT` con el valor «marta.ruiz@empresa.com,pablo.gil@empresa.com»
    Cuando «pablo.gil@empresa.com» da de alta el equipo «Monitor 12»
    Entonces recibe un 201 con el equipo «Monitor 12» en estado `disponible`

  @HU-ACC-02-2 @positivo
  Escenario: HU-ACC-02 criterio 2 (positivo)
    Dado la variable `CORREOS_IT` con el valor «Marta.Ruiz@empresa.com»
    Cuando «marta.ruiz@empresa.com» da de alta el equipo «Proyector 03»
    Entonces recibe un 201 con el equipo «Proyector 03» en estado `disponible`

  @HU-ACC-02-3 @negativo
  Escenario: HU-ACC-02 criterio 3 (negativo)
    Dado la variable `CORREOS_IT` con el valor «marta.ruiz@empresa.com» y el empleado «luis.gomez@empresa.com»
    Cuando el empleado da de alta el equipo «Portátil 08»
    Entonces recibe un 403 con `{"error": "Solo IT puede hacer esto."}` y «Portátil 08» no aparece en la lista de equipos
