# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-02
Característica: Consultar el historial de un equipo
  Como técnico de IT, quiero consultar los préstamos que ha tenido un equipo, para saber quién lo tuvo cuando falta o vuelve dañado.

  @HU-SEG-02-1 @positivo
  Escenario: HU-SEG-02 criterio 1 (positivo)
    Dado el equipo «Portátil 07» prestado y devuelto por luis.gomez@empresa.com y después reservado por ana.perez@empresa.com
    Cuando el técnico de IT consulta su historial
    Entonces ve primero el préstamo de ana.perez@empresa.com reservado y después el de luis.gomez@empresa.com devuelto

  @HU-SEG-02-2 @negativo
  Escenario: HU-SEG-02 criterio 2 (negativo)
    Dado ningún equipo con el id «no-existe»
    Cuando el técnico de IT consulta su historial
    Entonces recibe 404 con {"error": "No existe el equipo"}
