import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Tabla, type Columna, type Fila } from "../kit/index.js";

interface EquipoConEstado {
  id: string;
  nombre: string;
  estado: string;
  persona?: string;
  devolucion?: string;
}

const COLUMNAS: Columna[] = [
  { id: "nombre", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

/** Enseña los equipos con GET /api/equipos; si la API falla, enseña su mensaje con el Aviso del sistema de diseño
 * (web/kit/, ADR 0058 del harness). */
export function EquiposLista({ sesion }: { sesion: Sesion }) {
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<EquipoConEstado[]>(sesion, "/api/equipos")
      .then((equipos) => {
        setFilas(
          equipos.map((equipo) => ({
            id: equipo.id,
            nombre: equipo.nombre,
            estado: equipo.estado,
            persona: equipo.persona ?? "",
            devolucion: equipo.devolucion ?? "",
          })),
        );
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      {filas && <Tabla etiqueta="Equipos de la oficina" columnas={COLUMNAS} filas={filas} />}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
