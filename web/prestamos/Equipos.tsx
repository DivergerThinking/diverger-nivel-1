import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Tabla } from "../kit/index.js";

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
  { id: "accion", titulo: "Acción" },
];

/** Enseña la lista de equipos de GET /api/equipos y deja pedir uno disponible; si la API falla, enseña su mensaje tal cual. */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [devolucion, setDevolucion] = useState("");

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

  const pedir = (id: string) => {
    setError(null);
    api(sesion, `/api/equipos/${id}/solicitud`, { metodo: "POST", cuerpo: { devolucion } })
      .then(() => api<Equipo[]>(sesion, "/api/equipos"))
      .then(setEquipos)
      .catch(mostrarError);
  };

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      <Campo etiqueta="Fecha de devolución" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
      {error && <Aviso tipo="error">{error}</Aviso>}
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
            accion:
              equipo.estado === "disponible" ? (
                <Boton
                  alPulsar={() => {
                    pedir(equipo.id);
                  }}
                >
                  {`Pedir ${equipo.nombre}`}
                </Boton>
              ) : (
                ""
              ),
          }))}
          vacia="Todavía no hay equipos."
        />
      )}
    </section>
  );
}
