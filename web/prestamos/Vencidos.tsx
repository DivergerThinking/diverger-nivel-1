import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Tabla } from "../kit/index.js";
import { diasDeRetraso } from "./retraso.js";

interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

/**
 * Préstamos vencidos (spec/contextos/prestamos/pantallas.md, «prestamos-vencidos»), solo para IT: al abrirla lee los
 * préstamos vencidos con GET /api/prestamos/vencidos y los enseña en el orden en que llegan, del más antiguo al más
 * reciente, con el nombre del equipo, la persona, la devolución y los días de retraso (cambio C-002), que calcula la
 * pantalla con el día de Madrid del momento en que carga la lista. La persona solo los consulta. Si la API falla,
 * enseña su mensaje tal cual. `ahora` es el reloj: los tests lo fijan.
 */
const RELOJ = () => new Date();

export function Vencidos({ sesion, ahora = RELOJ }: { sesion: Sesion; ahora?: () => Date }) {
  const [vencidos, setVencidos] = useState<(Vencido & { diasDeRetraso: number })[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then((lista) => {
        const momento = ahora();
        setVencidos(lista.map((v) => ({ ...v, diasDeRetraso: diasDeRetraso(v.devolucion, momento) })));
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion, ahora]);

  return (
    <section aria-labelledby="prestamos-vencidos">
      <h2 id="prestamos-vencidos">Préstamos vencidos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {vencidos && (
        <Tabla
          etiqueta="Préstamos vencidos"
          operacion="prestamos.listarVencidos"
          columnas={[
            { id: "nombre", titulo: "Equipo" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
            { id: "diasDeRetraso", titulo: "Días de retraso" },
          ]}
          filas={vencidos.map((v) => ({
            id: v.id,
            nombre: v.nombre,
            persona: v.persona,
            devolucion: v.devolucion,
            diasDeRetraso: v.diasDeRetraso,
          }))}
          vacia="No hay préstamos vencidos."
        />
      )}
    </section>
  );
}
