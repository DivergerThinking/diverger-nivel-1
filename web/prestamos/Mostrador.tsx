import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, EtiquetaEstado, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

const mensaje = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Mostrador de IT (prestamos-mostrador, HU-ACC-02): solo IT. Enseña los equipos de GET /api/equipos con su nombre,
 * estado, persona y devolución, y los préstamos vencidos de GET /api/prestamos/vencidos, que solo puede leer IT. Si la
 * API falla, su mensaje tal cual, como el 403 «Solo IT puede hacer esto.».
 */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(mensaje(motivo));
      });
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then(setVencidos)
      .catch((motivo: unknown) => {
        setError(mensaje(motivo));
      });
  }, [sesion]);

  return (
    <section aria-labelledby="prestamos-mostrador">
      <h2 id="prestamos-mostrador">Mostrador de IT</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos"
          operacion="prestamos.listarEquipos"
          columnas={[
            { id: "nombre", titulo: "Equipo" },
            { id: "estado", titulo: "Estado" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
          ]}
          filas={equipos.map((e) => ({
            id: e.id,
            nombre: e.nombre,
            estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
            persona: e.persona ?? "",
            devolucion: e.devolucion ?? "",
          }))}
          vacia="No hay equipos."
        />
      )}
      {vencidos && (
        <Tabla
          etiqueta="Préstamos vencidos"
          operacion="prestamos.listarVencidos"
          columnas={[
            { id: "nombre", titulo: "Equipo" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
          ]}
          filas={vencidos.map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }))}
          vacia="No hay préstamos vencidos."
        />
      )}
    </section>
  );
}
