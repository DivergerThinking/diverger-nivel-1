# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Reservar a IT sus operaciones
  Como técnico de IT, quiero restringir las operaciones de IT a las cuentas de la lista de IT, para que un empleado no pueda entregar, prestar ni dar de alta equipos.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado CORREOS_IT con «it@empresa.com,inventario@empresa.com», ningún préstamo y un token de IT@Empresa.com
    Cuando consulta GET /api/prestamos/vencidos
    Entonces recibe 200 con una lista vacía

  @HU-ACC-02-2 @negativo
  Escenario: HU-ACC-02 criterio 2 (negativo)
    Dado la empleada ana.lopez@empresa.com, que no está en CORREOS_IT
    Cuando consulta GET /api/prestamos/vencidos
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}
