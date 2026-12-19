# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Reservar las operaciones de IT a sus cuentas
  Como técnico de IT, quiero hacer las operaciones de IT con mi cuenta de técnico sin que un empleado pueda hacerlas, para evitar que un empleado preste, entregue o dé de alta equipos por su cuenta.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado CORREOS_IT con «it@empresa.com,Soporte@empresa.com» y el técnico soporte@empresa.com con sesión iniciada
    Cuando consulta GET /api/prestamos/vencidos
    Entonces recibe 200 con la lista de préstamos vencidos

  @HU-ACC-02-2 @negativo
  Escenario: HU-ACC-02 criterio 2 (negativo)
    Dado la empleada ana.perez@empresa.com, que no está en CORREOS_IT, con sesión iniciada
    Cuando llama a POST /api/equipos con {"nombre": "Monitor 03"}
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y el equipo no se crea
