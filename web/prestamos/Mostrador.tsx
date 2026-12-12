import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Tabla } from "../kit/index.js";

interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

const COLUMNAS_VENCIDOS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

/** Mostrador de IT (spec/contextos/prestamos/pantallas.md, «prestamos-mostrador»): solo IT. Al abrirse lee
 * GET /api/prestamos/vencidos, que solo responde a las cuentas de CORREOS_IT (HU-ACC-02): enseña los vencidos o, si la
 * API lo rechaza, su mensaje tal cual. */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [errorDeAcceso, setErrorDeAcceso] = useState<string | null>(null);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then((lista) => {
        setVencidos(lista);
      })
      .catch((motivo: unknown) => {
        setErrorDeAcceso(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  return (
    <section aria-labelledby="prestamos-mostrador">
      <h2 id="prestamos-mostrador">Mostrador de IT</h2>
      {errorDeAcceso && <Aviso tipo="error">{errorDeAcceso}</Aviso>}
      {vencidos && (
        <>
          <h3>Préstamos vencidos</h3>
          <Tabla
            etiqueta="Préstamos vencidos"
            operacion="prestamos.listarVencidos"
            columnas={COLUMNAS_VENCIDOS}
            filas={vencidos.map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }))}
            vacia="No hay préstamos vencidos."
          />
        </>
      )}
    </section>
  );
}
