import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Tabla } from "../kit/index.js";

interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

const COLUMNAS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

/**
 * Préstamos vencidos (HU-SEG-01): solo para IT, que ve con GET /api/prestamos/vencidos los equipos prestados con
 * devolución anterior a hoy en Madrid, en el orden en que los da la API (del más antiguo al más reciente).
 */
export function Vencidos({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then((lista) => {
        if (vigente) setVencidos(lista);
      })
      .catch((motivo: unknown) => {
        if (vigente) setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
    return () => {
      vigente = false;
    };
  }, [sesion]);

  const filas = (vencidos ?? []).map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }));

  return (
    <section aria-labelledby="prestamos-vencidos">
      <h2 id="prestamos-vencidos">Préstamos vencidos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {vencidos && <Tabla etiqueta="Préstamos vencidos" columnas={COLUMNAS} filas={filas} vacia="No hay préstamos vencidos." />}
    </section>
  );
}
