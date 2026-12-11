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
 * Préstamos vencidos (pantalla prestamos-vencidos): solo IT. Enseña los equipos prestados con la fecha de devolución
 * anterior a hoy, en el orden de GET /api/prestamos/vencidos: del más antiguo al más reciente (HU-SEG-01).
 */
export function Vencidos({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then(setVencidos)
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  return (
    <section aria-labelledby="prestamos-vencidos">
      <h2 id="prestamos-vencidos">Préstamos vencidos</h2>
      {vencidos && (
        <Tabla
          etiqueta="Préstamos vencidos"
          columnas={COLUMNAS}
          filas={vencidos.map((vencido) => ({
            id: vencido.id,
            nombre: vencido.nombre,
            persona: vencido.persona,
            devolucion: vencido.devolucion,
          }))}
          vacia="No hay préstamos vencidos."
        />
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
