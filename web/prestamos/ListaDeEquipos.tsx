import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, EtiquetaEstado, Tabla } from "../kit/index.js";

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
];

/** Pide los equipos con su estado a GET /api/equipos y los enseña en una tabla; si la API falla, enseña su mensaje con el
 * Aviso del sistema de diseño (web/kit/, ADR 0058 del harness). */
export function ListaDeEquipos({ sesion }: { sesion: Sesion }) {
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

  return (
    <section aria-labelledby="lista-de-equipos">
      <h2 id="lista-de-equipos">Equipos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos de la oficina"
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
          }))}
        />
      )}
    </section>
  );
}
