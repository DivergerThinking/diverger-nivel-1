# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-SEG-02
Característica: Consultar el historial de un equipo
  Como responsable de IT, quiero consultar todos los préstamos de un equipo, para saber quién lo tuvo y cuándo si falta o vuelve dañado.

  @HU-SEG-02-1 @positivo
  Escenario: HU-SEG-02 criterio 1 (positivo)
    Dado el «Portátil 07» prestado y devuelto por luis.gomez@empresa.com y después reservado por ana.perez@empresa.com
    Cuando IT consulta su historial
    Entonces ve primero la reserva de ana.perez@empresa.com y después el préstamo devuelto de luis.gomez@empresa.com

  @HU-SEG-02-2 @negativo
  Escenario: HU-SEG-02 criterio 2 (negativo)
    Dado ningún equipo con el id no-existe
    Cuando IT consulta el historial de no-existe
    Entonces recibe 404 con {"error": "No existe el equipo"}
