import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Tabla } from "../kit/index.js";

/** Un préstamo vencido como lo da GET /api/prestamos/vencidos. */
export interface PrestamoVencido {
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

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Pantalla «prestamos-vencidos» (spec/contextos/prestamos/pantallas.md), solo para IT: los préstamos vencidos, de
 * prestamos.listarVencidos, en el orden en que los da la API (del más antiguo al más reciente). Sin ninguno, lo dice.
 * Si la API falla, enseña su mensaje tal cual.
 */
export function Vencidos({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<PrestamoVencido[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api<PrestamoVencido[]>(sesion, "/api/prestamos/vencidos")
      .then((lista) => {
        setVencidos(lista);
        setError(null);
      })
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      });
  }, [sesion]);

  return (
    <section aria-labelledby="prestamos-vencidos">
      <h2 id="prestamos-vencidos">Préstamos vencidos</h2>
      {vencidos && (
        <Tabla
          etiqueta="Préstamos vencidos"
          operacion="prestamos.listarVencidos"
          columnas={COLUMNAS}
          filas={vencidos.map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }))}
          vacia="No hay préstamos vencidos."
        />
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
