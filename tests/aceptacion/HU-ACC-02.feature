# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Reservar las operaciones de IT a sus cuentas
  Como técnico de IT, quiero restringir las operaciones de IT a las cuentas de la lista CORREOS_IT, para evitar que un empleado entregue o devuelva equipos por su cuenta y deje datos incorrectos en el inventario.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado CORREOS_IT con el valor «it@empresa.com,Inventario@empresa.com» y un token de inventario@empresa.com
    Cuando da de alta el equipo «Portátil 07»
    Entonces recibe 201 con el equipo en estado disponible

  @HU-ACC-02-2 @negativo
  Escenario: HU-ACC-02 criterio 2 (negativo)
    Dado CORREOS_IT con el valor «it@empresa.com» y un token de ana.perez@empresa.com
    Cuando da de alta el equipo «Portátil 07»
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}

  @HU-ACC-02-3 @negativo
  Escenario: HU-ACC-02 criterio 3 (negativo)
    Dado CORREOS_IT con el valor «it@empresa.com» y un token de ana.perez@empresa.com
    Cuando consulta los préstamos vencidos
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}
