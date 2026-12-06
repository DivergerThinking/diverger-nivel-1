# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-INV-02
Característica: Ver los equipos y su estado
  Como empleado, quiero ver todos los equipos con su estado, para saber qué está libre sin escribir a IT.

  @HU-INV-02-1 @positivo
  Escenario: HU-INV-02 criterio 1 (positivo)
    Dado el «Portátil 07» disponible y el «Proyector 02» prestado a ana.perez@empresa.com hasta el 2026-12-20
    Cuando un empleado consulta GET /api/equipos
    Entonces recibe 200 con el «Portátil 07» en estado disponible sin persona ni devolucion, y el «Proyector 02» en estado prestado con persona ana.perez@empresa.com y devolucion 2026-12-20

  @HU-INV-02-2 @positivo
  Escenario: HU-INV-02 criterio 2 (positivo)
    Dado ningún equipo dado de alta
    Cuando un empleado consulta GET /api/equipos
    Entonces recibe 200 con una lista vacía

  @HU-INV-02-3 @negativo
  Escenario: HU-INV-02 criterio 3 (negativo)
    Dado una petición sin token
    Cuando consulta GET /api/equipos
    Entonces recibe 401 con {"error": "Inicia sesión con Google."}
