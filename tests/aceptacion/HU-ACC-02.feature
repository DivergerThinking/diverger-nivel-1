# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Reservar a IT las operaciones de IT
  Como técnico de IT, quiero ser el único que puede hacer las operaciones marcadas «Solo IT», para evitar que un empleado dé de alta equipos, entregue o apunte devoluciones por su cuenta.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado CORREOS_IT con el valor «it@empresa.com,inventario@empresa.com» y un técnico con el token de IT@Empresa.com
    Cuando da de alta el equipo «Portátil 07» con POST /api/equipos
    Entonces recibe 201, porque dos correos son el mismo aunque cambien las mayúsculas

  @HU-ACC-02-2 @negativo
  Escenario: HU-ACC-02 criterio 2 (negativo)
    Dado CORREOS_IT con el valor «it@empresa.com» y una empleada con el token de ana.perez@empresa.com
    Cuando intenta dar de alta el equipo «Portátil 07» con POST /api/equipos
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y no se crea ningún equipo

  @HU-ACC-02-3 @negativo
  Escenario: HU-ACC-02 criterio 3 (negativo)
    Dado CORREOS_IT con el valor «it@empresa.com» y una empleada con el token de ana.perez@empresa.com
    Cuando consulta GET /api/prestamos/vencidos
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}

  @HU-ACC-02-4 @positivo
  Escenario: HU-ACC-02 criterio 4 (positivo)
    Dado la cuenta de servicio inventario@empresa.com incluida en CORREOS_IT
    Cuando pide el equipo «Portátil 07» con POST /api/equipos/{id}/solicitud y devolución 2099-11-20
    Entonces recibe 201, porque una cuenta de IT también puede hacer lo de un empleado
