import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, EtiquetaEstado, Tabla } from "../kit/index.js";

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

/**
 * Gestión de préstamos (HU-ACC-02): solo para IT, que ve los equipos con GET /api/equipos. Quién la ve lo decide
 * GET /api/prestamos/vencidos en index.tsx; la API sigue respondiendo 403 a quien no es de IT.
 */
export function Gestion({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  const filas = (equipos ?? []).map((e) => ({
    id: e.id,
    nombre: e.nombre,
    estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
    persona: e.persona ?? "",
    devolucion: e.devolucion ?? "",
  }));

  return (
    <section aria-labelledby="prestamos-gestion">
      <h2 id="prestamos-gestion">Gestión de préstamos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && <Tabla etiqueta="Gestión de préstamos" columnas={COLUMNAS} filas={filas} vacia="No hay equipos dados de alta." />}
    </section>
  );
}
