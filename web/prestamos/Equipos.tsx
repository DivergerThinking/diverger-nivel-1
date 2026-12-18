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

const COLUMNAS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Equipos (pantalla «prestamos-equipos», HU-ACC-01 y HU-INV-02): quien ha iniciado sesión con Google ve los equipos con su estado
 * (GET /api/equipos) y, si está reservado o prestado, la persona y la fecha de devolución.
 */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      });
  }, [sesion]);

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Tabla
        etiqueta="Equipos"
        operacion="prestamos.listarEquipos"
        columnas={COLUMNAS}
        filas={equipos.map((e) => ({
          id: e.id,
          nombre: e.nombre,
          estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
          persona: e.persona ?? "",
          devolucion: e.devolucion ?? "",
        }))}
        vacia="No hay equipos."
      />
    </section>
  );
}
