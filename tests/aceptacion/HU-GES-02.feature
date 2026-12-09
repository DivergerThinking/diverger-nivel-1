# language: es
# Generado por Diverger desde .diverger/prestamo-de-equipos-de-la-oficina/backlog.json. No se edita a mano: se regenera.

@HU-GES-02
Característica: Entregar un equipo reservado
  Como técnico de IT, quiero entregar un equipo reservado a quien lo pidió, para saber en todo momento quién tiene cada equipo reservado que ya se ha recogido.

  @HU-GES-02-1 @positivo
  Escenario: HU-GES-02 criterio 1 (positivo)
    Dado un técnico de IT y «Portátil 07» reservado por ana.perez@empresa.com hasta el 2099-11-20
    Cuando entrega el equipo
    Entonces recibe 200 y el equipo queda prestado a ana.perez@empresa.com con devolución 2099-11-20

  @HU-GES-02-2 @negativo
  Escenario: HU-GES-02 criterio 2 (negativo)
    Dado un técnico de IT y «Portátil 07» disponible
    Cuando entrega el equipo
    Entonces recibe 409 con «El equipo no está reservado»

  @HU-GES-02-3 @negativo
  Escenario: HU-GES-02 criterio 3 (negativo)
    Dado un técnico de IT
    Cuando entrega el equipo con id «no-existe»
    Entonces recibe 404 con «No existe el equipo»

  @HU-GES-02-4 @negativo
  Escenario: HU-GES-02 criterio 4 (negativo)
    Dado una empleada que no está en CORREOS_IT y «Portátil 07» reservado
    Cuando entrega el equipo
    Entonces recibe 403 con «Solo IT puede hacer esto.»
