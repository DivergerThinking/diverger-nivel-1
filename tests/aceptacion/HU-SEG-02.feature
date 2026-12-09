# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-02
Característica: Consultar el historial de un equipo
  Como técnico de IT, quiero consultar el historial de préstamos de un equipo, para saber quién lo ha tenido y cuándo, sin la hoja de cálculo.

  @HU-SEG-02-1 @positivo
  Escenario: HU-SEG-02 criterio 1 (positivo)
    Dado un técnico de IT y «Portátil 07», prestado y devuelto por luis.gomez@empresa.com con devolución 2026-11-20 y ahora reservado por ana.perez@empresa.com hasta el 2099-11-20
    Cuando consulta su historial
    Entonces ve primero ana.perez@empresa.com, 2099-11-20, reservado, y después luis.gomez@empresa.com, 2026-11-20, devuelto

  @HU-SEG-02-2 @negativo
  Escenario: HU-SEG-02 criterio 2 (negativo)
    Dado un técnico de IT
    Cuando consulta el historial del equipo con id «no-existe»
    Entonces recibe 404 con «No existe el equipo»
