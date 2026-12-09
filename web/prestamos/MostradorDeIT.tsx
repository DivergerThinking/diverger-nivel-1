import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Tabla } from "../kit/index.js";

interface EquipoConEstado {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

const COLUMNAS = [
  { id: "nombre", titulo: "Nombre" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
  { id: "accion", titulo: "Acción" },
];

/** Enseña los equipos de GET /api/equipos a IT en una tabla. Un equipo reservado se entrega con POST /api/equipos/{id}/entrega,
 * y la fila pasa a prestado con la misma persona y devolución. Si la API falla, enseña su mensaje con el Aviso del sistema de
 * diseño (web/kit/, ADR 0058 del harness). */
export function MostradorDeIT({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<EquipoConEstado[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<EquipoConEstado[]>(sesion, "/api/equipos")
      .then((lista) => {
        setEquipos(lista);
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  const entregar = (id: string) => {
    setError(null);
    api<EquipoConEstado>(sesion, `/api/equipos/${encodeURIComponent(id)}/entrega`, { metodo: "POST" })
      .then((entregado) => {
        setEquipos((actuales) => actuales?.map((equipo) => (equipo.id === entregado.id ? entregado : equipo)) ?? null);
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  };

  return (
    <section aria-labelledby="mostrador-de-it">
      <h2 id="mostrador-de-it">Mostrador de IT</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos para el mostrador"
          columnas={COLUMNAS}
          vacia="No hay equipos dados de alta."
          filas={equipos.map((equipo) => ({
            id: equipo.id,
            nombre: equipo.nombre,
            estado: (
              <EtiquetaEstado texto={equipo.estado} tono={equipo.estado === "disponible" ? "exito" : "neutro"} />
            ),
            persona: equipo.persona ?? "",
            devolucion: equipo.devolucion ?? "",
            accion:
              equipo.estado === "reservado" ? (
                <Boton variante="primario" alPulsar={() => {
                  entregar(equipo.id);
                }}>
                  Entregar
                </Boton>
              ) : (
                ""
              ),
          }))}
        />
      )}
    </section>
  );
}
