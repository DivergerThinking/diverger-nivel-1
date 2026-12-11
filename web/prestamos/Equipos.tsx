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
 * Equipos (HU-ACC-01, HU-SOL-01, HU-SOL-02): con la sesión de Google, la persona ve los equipos con GET /api/equipos,
 * con su estado y, si están reservados o prestados, quién los tiene y su devolución; y pide uno disponible indicando la
 * fecha de devolución con POST /api/equipos/{id}/solicitud.
 */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [devolucion, setDevolucion] = useState("");
  const [reservado, setReservado] = useState<Equipo | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vigente = true;
    api<Equipo[]>(sesion, "/api/equipos")
      .then((lista) => {
        if (vigente) setEquipos(lista);
      })
      .catch((motivo: unknown) => {
        if (vigente) setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
    return () => {
      vigente = false;
    };
  }, [sesion]);

  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible");
  // El equipo que se pide: el elegido si sigue disponible; si no, el primero disponible.
  const equipoPedido = disponibles.find((e) => e.id === elegido) ?? disponibles[0];

  const pedir = () => {
    if (!equipoPedido) return;
    setEnviando(true);
    setError(null);
    setReservado(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(equipoPedido.id)}/solicitud`, { metodo: "POST", cuerpo: { devolucion } })
      .then((equipo) => {
        setReservado(equipo);
        setEquipos((lista) => (lista ?? []).map((e) => (e.id === equipo.id ? equipo : e)));
        setDevolucion("");
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const filas = (equipos ?? []).map((e) => ({
    id: e.id,
    nombre: e.nombre,
    estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
    persona: e.persona ?? "",
    devolucion: e.devolucion ?? "",
  }));

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {reservado && (
        <Aviso tipo="exito">
          Equipo «{reservado.nombre}» reservado a tu nombre con devolución {reservado.devolucion}.
        </Aviso>
      )}
      {equipos && <Tabla etiqueta="Equipos" columnas={COLUMNAS} filas={filas} vacia="No hay equipos dados de alta." />}
      {equipos &&
        (equipoPedido ? (
          <Formulario etiqueta="Pedir un equipo" alEnviar={pedir}>
            <Selector
              etiqueta="Equipo"
              opciones={disponibles.map((e) => ({ id: e.id, texto: e.nombre }))}
              valor={equipoPedido.id}
              alCambiar={setElegido}
            />
            <Campo etiqueta="Fecha de devolución" tipo="date" valor={devolucion} alCambiar={setDevolucion} obligatorio />
            <Boton variante="primario" enviar desactivado={enviando}>Pedir</Boton>
          </Formulario>
        ) : (
          <ListaVacia mensaje="No hay equipos disponibles para pedir." />
        ))}
    </section>
  );
}
