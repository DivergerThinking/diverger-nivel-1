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
  { id: "nombre", titulo: "Equipo" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * IT ve los préstamos vencidos (GET /api/prestamos/vencidos), del más antiguo al más reciente como los da la API, con el
 * nombre del equipo, la persona y la fecha de devolución. Si la API falla, su mensaje.
 */
export function PrestamosVencidos({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then((lista) => {
        if (vigente) setVencidos(lista);
      })
      .catch((motivo: unknown) => {
        if (vigente) setError(mensajeDe(motivo));
      });
    return () => {
      vigente = false;
    };
  }, [sesion]);

  const filas: Fila[] = (vencidos ?? []).map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }));

  return (
    <section aria-labelledby="prestamos-vencidos">
      <h2 id="prestamos-vencidos">Préstamos vencidos</h2>
      {vencidos && <Tabla etiqueta="Préstamos vencidos" columnas={COLUMNAS} filas={filas} vacia="No hay préstamos vencidos." />}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
