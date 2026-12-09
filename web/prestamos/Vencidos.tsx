import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Tabla, type Fila } from "../kit/index.js";

interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

const COLUMNAS = [
  { id: "equipo", titulo: "Equipo" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

function filaDe(vencido: Vencido): Fila {
  return { id: vencido.id, equipo: vencido.nombre, persona: vencido.persona, devolucion: vencido.devolucion };
}

/**
 * Los préstamos vencidos (HU-SEG-01): los equipos prestados con la fecha de devolución ya pasada, del más antiguo al más
 * reciente, con GET /api/prestamos/vencidos. Solo la ve IT (ver index.tsx). Si la API falla, enseña su mensaje tal cual con
 * el Aviso del sistema de diseño (web/kit/, ADR 0058 del harness).
 */
export function Vencidos({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos").then(setVencidos, (motivo: unknown) => {
      setError(motivo instanceof Error ? motivo.message : String(motivo));
    });
  }, [sesion]);

  return (
    <section aria-labelledby="prestamos-vencidos">
      <h2 id="prestamos-vencidos">Préstamos vencidos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {vencidos && (
        <Tabla etiqueta="Préstamos vencidos" columnas={COLUMNAS} filas={vencidos.map(filaDe)} vacia="No hay préstamos vencidos." />
      )}
    </section>
  );
}
