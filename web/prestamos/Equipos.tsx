import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, ListaVacia, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

const COLUMNAS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

/**
 * Equipos (pantalla prestamos-equipos): la lista de GET /api/equipos con el estado, la persona y la fecha de devolución,
 * y el formulario para pedir un equipo disponible con su fecha de devolución (POST /api/equipos/{id}/solicitud, HU-PRE-01).
 * Si la fecha falta, no existe o ya ha pasado, enseña el mensaje de la API tal cual (HU-PRE-05).
 */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [devolucion, setDevolucion] = useState("");
  const [reservado, setReservado] = useState<Equipo | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then((lista) => {
        setEquipos(lista);
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  const disponibles = (equipos ?? []).filter((equipo) => equipo.estado === "disponible");
  // Sin elegir, el primero disponible: así siempre hay un equipo en el formulario.
  const equipoId = elegido !== null && disponibles.some((equipo) => equipo.id === elegido) ? elegido : (disponibles[0]?.id ?? null);

  const pedir = () => {
    if (equipoId === null) return;
    setEnviando(true);
    setError(null);
    setReservado(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(equipoId)}/solicitud`, { metodo: "POST", cuerpo: { devolucion } })
      .then((equipo) => {
        setReservado(equipo);
        setEquipos((lista) => (lista ?? []).map((otro) => (otro.id === equipo.id ? equipo : otro)));
        setElegido(null);
        setDevolucion("");
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      {equipos && (
        <Tabla
          etiqueta="Equipos"
          columnas={COLUMNAS}
          filas={equipos.map((equipo) => ({
            id: equipo.id,
            nombre: equipo.nombre,
            estado: <EtiquetaEstado texto={equipo.estado} tono={equipo.estado === "disponible" ? "exito" : "neutro"} />,
            persona: equipo.persona ?? "",
            devolucion: equipo.devolucion ?? "",
          }))}
          vacia="No hay equipos dados de alta."
        />
      )}
      {equipos && equipos.length > 0 && disponibles.length === 0 && <ListaVacia mensaje="Ahora no hay ningún equipo disponible para pedir." />}
      {disponibles.length > 0 && (
        <Formulario etiqueta="Pedir un equipo" alEnviar={pedir}>
          <Selector
            etiqueta="Equipo"
            opciones={disponibles.map((equipo) => ({ id: equipo.id, texto: equipo.nombre }))}
            valor={equipoId}
            alCambiar={setElegido}
          />
          <Campo etiqueta="Fecha de devolución" tipo="date" valor={devolucion} alCambiar={setDevolucion} obligatorio />
          <Boton variante="primario" enviar desactivado={enviando}>
            Pedir
          </Boton>
        </Formulario>
      )}
      {reservado && (
        <Aviso tipo="exito">
          «{reservado.nombre}» reservado a tu nombre hasta el {reservado.devolucion}. IT te lo entregará en el mostrador.
        </Aviso>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
