# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-ACC-02
Característica: Reservar a IT sus operaciones
  Como equipo, quiero restringir las operaciones de IT a las cuentas de CORREOS_IT, para que un empleado no pueda dar de alta, entregar ni prestar equipos, uno de los riesgos declarados.

  @HU-ACC-02-1 @positivo
  Escenario: HU-ACC-02 criterio 1 (positivo)
    Dado CORREOS_IT con el valor "it1@empresa.com,inventario@empresa.com" y una sesión de IT1@Empresa.com
    Cuando consulta GET /api/prestamos/vencidos
    Entonces recibe 200, porque los correos se comparan sin distinguir mayúsculas

  @HU-ACC-02-2 @negativo
  Escenario: HU-ACC-02 criterio 2 (negativo)
    Dado CORREOS_IT con el valor "it1@empresa.com" y una sesión de empleado1@empresa.com
    Cuando envía POST /api/equipos con {"nombre": "Portátil 07"}
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."} y no se crea el equipo
