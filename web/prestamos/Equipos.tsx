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

const COLUMNAS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

const mensajeDe = (motivo: unknown): string => (motivo instanceof Error ? motivo.message : String(motivo));

/** Equipos (spec/contextos/prestamos/pantallas.md, «prestamos-equipos»): cualquier persona con la sesión iniciada ve los
 * equipos con GET /api/equipos, con su estado y, si están reservados o prestados, la persona y la devolución. En un
 * equipo disponible escribe la fecha de devolución y lo pide con POST /api/equipos/{id}/solicitud (HU-PRE-01). Si la API
 * falla, enseña su mensaje tal cual. */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [devolucion, setDevolucion] = useState("");
  const [errorAlPedir, setErrorAlPedir] = useState<string | null>(null);
  const [reservado, setReservado] = useState<Equipo | null>(null);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then((lista) => {
        setEquipos(lista);
      })
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      });
  }, [sesion]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible");
  // El equipo elegido, o el primero disponible si aún no se ha elegido ninguno o el elegido ya no está libre.
  const elegido = disponibles.some((e) => e.id === id) ? id : (disponibles[0]?.id ?? null);

  const pedir = () => {
    if (!elegido) return;
    setEnviando(true);
    setErrorAlPedir(null);
    setReservado(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(elegido)}/solicitud`, { metodo: "POST", cuerpo: { devolucion } })
      .then((equipo) => {
        setReservado(equipo);
        setDevolucion("");
        cargar();
      })
      .catch((motivo: unknown) => {
        setErrorAlPedir(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos"
          operacion="prestamos.listarEquipos"
          columnas={COLUMNAS}
          filas={equipos.map((e) => ({
            id: e.id,
            nombre: e.nombre,
            estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
            persona: e.persona ?? "",
            devolucion: e.devolucion ?? "",
          }))}
          vacia="No hay equipos dados de alta."
        />
      )}
      {equipos && (
        <>
          <h3>Pedir un equipo</h3>
          <Formulario etiqueta="Pedir un equipo" operacion="prestamos.pedirEquipo" alEnviar={pedir}>
            <Selector
              etiqueta="Equipo"
              nombre="id"
              opciones={disponibles.map((e) => ({ id: e.id, texto: e.nombre }))}
              valor={elegido}
              alCambiar={setId}
              textoVacio="No hay equipos disponibles"
            />
            <Campo etiqueta="Fecha de devolución" nombre="devolucion" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
            <Boton variante="primario" enviar desactivado={enviando || !elegido}>
              Pedir
            </Boton>
          </Formulario>
          {errorAlPedir && <Aviso tipo="error">{errorAlPedir}</Aviso>}
          {reservado && (
            <Aviso tipo="exito">
              {`${reservado.nombre} reservado a ${reservado.persona ?? ""} hasta el ${reservado.devolucion ?? ""}.`}
            </Aviso>
          )}
        </>
      )}
    </section>
  );
}
