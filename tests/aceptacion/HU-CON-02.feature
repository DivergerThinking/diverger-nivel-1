# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-CON-02
Característica: Consultar el historial de un equipo
  Como técnico de IT, quiero consultar todos los préstamos de un equipo, para saber quién tuvo el equipo antes y con qué fechas.

  @HU-CON-02-1 @positivo
  Escenario: HU-CON-02 criterio 1 (positivo)
    Dado el equipo «Portátil 07», prestado y devuelto por luis.gomez@empresa.com con devolución 2026-11-01 y ahora reservado a ana.perez@empresa.com con devolución 2099-11-20
    Cuando un técnico de IT consulta su historial
    Entonces ve primero el de ana.perez@empresa.com reservado y después el de luis.gomez@empresa.com devuelto

  @HU-CON-02-2 @negativo
  Escenario: HU-CON-02 criterio 2 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando un técnico de IT consulta el historial del equipo «no-existe»
    Entonces recibe 404 con {"error": "No existe el equipo"}

  @HU-CON-02-3 @negativo
  Escenario: HU-CON-02 criterio 3 (negativo)
    Dado la empleada ana.perez@empresa.com, que no está en CORREOS_IT
    Cuando consulta el historial de «Portátil 07»
    Entonces recibe 403 con {"error": "Solo IT puede hacer esto."}
