import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, EtiquetaEstado, Tabla } from "../kit/index.js";

/** Un equipo con su estado, como lo devuelve GET /api/equipos (Equipo del contrato de préstamos). */
interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

function mensajeDe(motivo: unknown): string {
  return motivo instanceof Error ? motivo.message : String(motivo);
}

/**
 * Equipos (spec/contextos/prestamos/pantallas.md, prestamos-equipos), para cualquiera con la sesión iniciada: la lista de
 * GET /api/equipos con el nombre y el estado de cada equipo y, si está reservado o prestado, la persona y la devolución.
 * Si la API falla, enseña su mensaje tal cual.
 */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      });
  }, [sesion]);

  return (
    <section aria-labelledby="prestamos-equipos-titulo">
      <h2 id="prestamos-equipos-titulo">Equipos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos"
          operacion="prestamos.listarEquipos"
          columnas={[
            { id: "nombre", titulo: "Nombre" },
            { id: "estado", titulo: "Estado" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
          ]}
          filas={equipos.map((equipo) => ({
            id: equipo.id,
            nombre: equipo.nombre,
            estado: <EtiquetaEstado texto={equipo.estado} tono={equipo.estado === "disponible" ? "exito" : "neutro"} />,
            persona: equipo.persona ?? "",
            devolucion: equipo.devolucion ?? "",
          }))}
          vacia="Todavía no hay equipos."
        />
      )}
    </section>
  );
}
