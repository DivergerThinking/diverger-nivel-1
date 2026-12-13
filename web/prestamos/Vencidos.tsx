import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Tabla } from "../kit/index.js";

/** Un préstamo vencido, como lo devuelve GET /api/prestamos/vencidos (Vencido del contrato de préstamos). */
interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

function mensajeDe(motivo: unknown): string {
  return motivo instanceof Error ? motivo.message : String(motivo);
}

/**
 * Préstamos vencidos (spec/contextos/prestamos/pantallas.md, prestamos-vencidos), solo para IT: los equipos prestados con
 * la devolución anterior a hoy de GET /api/prestamos/vencidos, en el orden de la API (del más antiguo al más reciente),
 * con el nombre del equipo, la persona y la devolución (HU-SEG-01). Si la API falla, enseña su mensaje tal cual.
 */
export function Vencidos({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then(setVencidos)
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      });
  }, [sesion]);

  return (
    <section aria-labelledby="prestamos-vencidos-titulo">
      <h2 id="prestamos-vencidos-titulo">Préstamos vencidos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {vencidos && (
        <Tabla
          etiqueta="Préstamos vencidos"
          operacion="prestamos.listarVencidos"
          columnas={[
            { id: "nombre", titulo: "Equipo" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
          ]}
          filas={vencidos.map((vencido) => ({ id: vencido.id, nombre: vencido.nombre, persona: vencido.persona, devolucion: vencido.devolucion }))}
          vacia="No hay préstamos vencidos."
        />
      )}
    </section>
  );
}
