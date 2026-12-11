import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Formulario, ListaVacia, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
}

interface EntradaHistorial {
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

const COLUMNAS = [
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
  { id: "estado", titulo: "Estado" },
];

/**
 * Historial de un equipo (HU-SEG-02): solo para IT, que elige un equipo de GET /api/equipos y consulta con
 * GET /api/equipos/{id}/historial sus préstamos, en el orden en que los da la API (del más reciente al más antiguo).
 * Quién la ve lo decide GET /api/prestamos/vencidos en index.tsx; la API sigue respondiendo 403 a quien no es de IT.
 */
export function Historial({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [historial, setHistorial] = useState<{ equipo: Equipo; entradas: EntradaHistorial[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [consultando, setConsultando] = useState(false);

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

  // El equipo que se consulta: el elegido si sigue en la lista; si no, el primero.
  const equipo = (equipos ?? []).find((e) => e.id === elegido) ?? equipos?.[0];

  const consultar = () => {
    if (!equipo) return;
    setConsultando(true);
    setError(null);
    setHistorial(null);
    api<EntradaHistorial[]>(sesion, `/api/equipos/${encodeURIComponent(equipo.id)}/historial`)
      .then((entradas) => {
        setHistorial({ equipo, entradas });
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      })
      .finally(() => {
        setConsultando(false);
      });
  };

  const filas = (historial?.entradas ?? []).map((entrada, posicion) => ({
    // La API no da id a las entradas: su posición en el orden de la API las distingue.
    id: String(posicion),
    persona: entrada.persona,
    devolucion: entrada.devolucion,
    estado: <EtiquetaEstado texto={entrada.estado} tono={entrada.estado === "devuelto" ? "exito" : "neutro"} />,
  }));

  return (
    <section aria-labelledby="prestamos-historial">
      <h2 id="prestamos-historial">Historial de un equipo</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos &&
        (equipo ? (
          <Formulario etiqueta="Consultar el historial de un equipo" alEnviar={consultar}>
            <Selector
              etiqueta="Equipo"
              opciones={equipos.map((e) => ({ id: e.id, texto: e.nombre }))}
              valor={equipo.id}
              alCambiar={(id) => {
                setElegido(id);
                setHistorial(null);
              }}
            />
            <Boton variante="primario" enviar desactivado={consultando}>Consultar el historial</Boton>
          </Formulario>
        ) : (
          <ListaVacia mensaje="No hay equipos dados de alta." />
        ))}
      {historial && (
        <Tabla
          etiqueta={`Historial de «${historial.equipo.nombre}»`}
          columnas={COLUMNAS}
          filas={filas}
          vacia="Este equipo no se ha prestado nunca."
        />
      )}
    </section>
  );
}
