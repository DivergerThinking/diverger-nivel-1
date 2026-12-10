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
  { id: "nombre", titulo: "Nombre" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

/** Enseña los préstamos vencidos de GET /api/prestamos/vencidos en una tabla, del más antiguo al más reciente. La pantalla
 * solo consulta: no hay acciones. Si la API falla, enseña su mensaje con el Aviso del sistema de diseño (web/kit/, ADR 0058
 * del harness). */
export function ListaDeVencidos({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then((lista) => {
        setVencidos(lista);
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  return (
    <section aria-labelledby="prestamos-vencidos">
      <h2 id="prestamos-vencidos">Préstamos vencidos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {vencidos && (
        <Tabla
          etiqueta="Préstamos vencidos"
          columnas={COLUMNAS}
          vacia="No hay préstamos vencidos."
          filas={vencidos.map((vencido) => ({
            id: vencido.id,
            nombre: vencido.nombre,
            persona: vencido.persona,
            devolucion: vencido.devolucion,
          }))}
        />
      )}
    </section>
  );
}
