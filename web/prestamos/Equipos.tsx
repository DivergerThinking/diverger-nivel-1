import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Tabla, type Fila } from "../kit/index.js";

/** Un equipo como lo da GET /api/equipos: disponible sin persona ni devolucion; reservado o prestado, con las dos. */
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
 * Pantalla «prestamos-equipos» (spec/contextos/prestamos/pantallas.md): el correo de la sesión y todos los equipos
 * con su estado, de prestamos.listarEquipos. Si la API falla, enseña su mensaje tal cual.
 */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      });
  }, [sesion]);

  const filas: Fila[] = (equipos ?? []).map((e) => ({
    id: e.id,
    nombre: e.nombre,
    estado: e.estado,
    persona: e.persona ?? "",
    devolucion: e.devolucion ?? "",
  }));

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      <p>Has entrado como {sesion.persona.email}.</p>
      {equipos && <Tabla etiqueta="Equipos" operacion="prestamos.listarEquipos" columnas={COLUMNAS} filas={filas} vacia="No hay equipos dados de alta." />}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
