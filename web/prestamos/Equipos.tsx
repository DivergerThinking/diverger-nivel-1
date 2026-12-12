import { useCallback, useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

/**
 * Equipos (spec/contextos/prestamos/pantallas.md, «prestamos-equipos»): con la sesión iniciada con Google, la lista de
 * equipos de GET /api/equipos con su nombre y su estado y, si están reservados o prestados, la persona y la devolución
 * (HU-ACC-01, HU-ACC-03). La persona elige un equipo disponible y lo pide con su fecha de devolución con
 * POST /api/equipos/{id}/solicitud (HU-PRE-01). Si la API falla, enseña su mensaje tal cual: también los de la fecha
 * de devolución que falta, no existe o ya ha pasado, que valida la API con el día de Madrid (HU-PRE-05).
 */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [equipoId, setEquipoId] = useState<string | null>(null);
  const [devolucion, setDevolucion] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [reservado, setReservado] = useState<Equipo | null>(null);
  const [errorSolicitud, setErrorSolicitud] = useState<string | null>(null);

  const cargar = useCallback(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then((lista) => {
        setEquipos(lista);
        setError(null);
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  useEffect(cargar, [cargar]);

  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible");
  // Sin elección, el primer equipo disponible.
  const elegido = disponibles.some((e) => e.id === equipoId) ? equipoId : (disponibles[0]?.id ?? null);

  const pedir = () => {
    setErrorSolicitud(null);
    setReservado(null);
    if (!elegido) return;
    setEnviando(true);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(elegido)}/solicitud`, { metodo: "POST", cuerpo: { devolucion } })
      .then((equipo) => {
        setReservado(equipo);
        setDevolucion("");
        setEquipoId(null);
        cargar();
      })
      .catch((motivo: unknown) => {
        setErrorSolicitud(motivo instanceof Error ? motivo.message : String(motivo));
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
          operacion="prestamos.listarEquipos"
          columnas={[
            { id: "nombre", titulo: "Equipo" },
            { id: "estado", titulo: "Estado" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
          ]}
          filas={equipos.map((e) => ({
            id: e.id,
            nombre: e.nombre,
            estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
            persona: e.persona ?? "",
            devolucion: e.devolucion ?? "",
          }))}
          vacia="No hay equipos."
        />
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <>
          <h3>Pedir un equipo</h3>
          <Formulario etiqueta="Pedir un equipo" operacion="prestamos.solicitarEquipo" alEnviar={pedir}>
            <Selector
              etiqueta="Equipo"
              nombre="id"
              opciones={disponibles.map((e) => ({ id: e.id, texto: e.nombre }))}
              valor={elegido}
              alCambiar={setEquipoId}
              textoVacio="No hay equipos disponibles"
            />
            <Campo etiqueta="Fecha de devolución" nombre="devolucion" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
            <Boton variante="primario" enviar desactivado={enviando || !elegido}>
              Pedir
            </Boton>
          </Formulario>
          {errorSolicitud && <Aviso tipo="error">{errorSolicitud}</Aviso>}
          {reservado && (
            <Aviso tipo="exito">
              «{reservado.nombre}» reservado a tu nombre hasta el {reservado.devolucion}. Recógelo en IT.
            </Aviso>
          )}
        </>
      )}
    </section>
  );
}
