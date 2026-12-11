# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Reservar a IT sus operaciones
  Como responsable de IT, quiero restringir las operaciones de IT a las cuentas de CORREOS_IT, para evitar que un empleado entregue, preste o dé de alta equipos por su cuenta.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado CORREOS_IT con el valor «it@empresa.com,inventario@empresa.com» y una persona con la cuenta IT@Empresa.com
    Cuando pide los préstamos vencidos
    Entonces recibe 200 con la lista de vencidos

  @HU-ACC-02-2 @negativo
  Escenario: HU-ACC-02 criterio 2 (negativo)
    Dado un empleado con la cuenta ana.perez@empresa.com, que no está en CORREOS_IT
    Cuando pide los préstamos vencidos
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}
