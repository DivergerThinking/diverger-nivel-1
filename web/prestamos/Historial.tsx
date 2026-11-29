import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, EtiquetaEstado, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
}

interface PrestamoDelHistorial {
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

const COLUMNAS = [
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
  { id: "estado", titulo: "Estado" },
];

/** El historial de un equipo, del préstamo más reciente al más antiguo; si la API falla, enseña su mensaje tal cual. */
export function Historial({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [equipo, setEquipo] = useState<string | null>(null);
  const [historial, setHistorial] = useState<PrestamoDelHistorial[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mostrarError = (motivo: unknown) => {
    setError(motivo instanceof Error ? motivo.message : String(motivo));
  };

  useEffect(() => {
    let vigente = true;
    api<Equipo[]>(sesion, "/api/equipos")
      .then((lista) => {
        if (vigente) setEquipos(lista);
      })
      .catch((motivo: unknown) => {
        if (vigente) mostrarError(motivo);
      });
    return () => {
      vigente = false;
    };
  }, [sesion]);

  const elegir = (id: string) => {
    setEquipo(id);
    setError(null);
    setHistorial(null);
    api<PrestamoDelHistorial[]>(sesion, `/api/equipos/${id}/historial`)
      .then(setHistorial)
      .catch(mostrarError);
  };

  return (
    <section aria-labelledby="prestamos-historial">
      <h2 id="prestamos-historial">Historial de un equipo</h2>
      {equipos && (
        <Selector
          etiqueta="Equipo"
          opciones={equipos.map(({ id, nombre }) => ({ id, texto: nombre }))}
          valor={equipo}
          alCambiar={elegir}
        />
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {historial && (
        <Tabla
          etiqueta="Historial del equipo"
          columnas={COLUMNAS}
          filas={historial.map(({ persona, devolucion, estado }, indice) => ({
            id: String(indice),
            persona,
            devolucion,
            estado: <EtiquetaEstado texto={estado} tono={estado === "devuelto" ? "exito" : "neutro"} />,
          }))}
          vacia="Este equipo todavía no tiene préstamos."
        />
      )}
    </section>
  );
}
