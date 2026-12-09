import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, EtiquetaEstado, Tabla, type Fila } from "../kit/index.js";

interface EquipoDeLaLista {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

const ETIQUETA: Record<EquipoDeLaLista["estado"], { texto: string; tono: "exito" | "neutro" | "error" }> = {
  disponible: { texto: "Disponible", tono: "exito" },
  reservado: { texto: "Reservado", tono: "neutro" },
  prestado: { texto: "Prestado", tono: "error" },
};

const COLUMNAS = [
  { id: "equipo", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

function filaDe(equipo: EquipoDeLaLista): Fila {
  const etiqueta = ETIQUETA[equipo.estado];
  return {
    id: equipo.id,
    equipo: equipo.nombre,
    estado: <EtiquetaEstado texto={etiqueta.texto} tono={etiqueta.tono} />,
    persona: equipo.persona ?? "",
    devolucion: equipo.devolucion ?? "",
  };
}

/**
 * Enseña los equipos con GET /api/equipos: su estado y, si están reservados o prestados, la persona y la fecha de
 * devolución. Si la API falla, enseña su mensaje tal cual con el Aviso del sistema de diseño (web/kit/, ADR 0058 del harness).
 */
export function ListaEquipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<EquipoDeLaLista[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<EquipoDeLaLista[]>(sesion, "/api/equipos").then(setEquipos, (motivo: unknown) => {
      setError(motivo instanceof Error ? motivo.message : String(motivo));
    });
  }, [sesion]);

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos de la oficina"
          columnas={COLUMNAS}
          filas={equipos.map(filaDe)}
          vacia="No hay equipos dados de alta."
        />
      )}
    </section>
  );
}
