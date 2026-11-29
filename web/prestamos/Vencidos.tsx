import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Tabla } from "../kit/index.js";

interface PrestamoVencido {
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

/** Los préstamos vencidos, del más antiguo al más reciente; si la API falla, enseña su mensaje tal cual. */
export function Vencidos({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<PrestamoVencido[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    api<PrestamoVencido[]>(sesion, "/api/prestamos/vencidos")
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

  return (
    <section aria-labelledby="prestamos-vencidos">
      <h2 id="prestamos-vencidos">Préstamos vencidos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {vencidos && (
        <Tabla
          etiqueta="Préstamos vencidos"
          columnas={COLUMNAS}
          filas={vencidos.map(({ id, nombre, persona, devolucion }) => ({ id, nombre, persona, devolucion }))}
          vacia="No hay préstamos vencidos."
        />
      )}
    </section>
  );
}
