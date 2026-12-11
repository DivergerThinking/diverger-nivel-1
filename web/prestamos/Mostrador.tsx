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

const COLUMNAS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

/**
 * Mostrador de IT (pantalla prestamos-mostrador): solo IT. Primero GET /api/prestamos/vencidos, que responde 403 a quien
 * no es de IT (HU-ACC-02); después los equipos de GET /api/equipos con su estado, marcando los prestados vencidos.
 */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [vencidos, setVencidos] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then(async (lista) => {
        const todos = await api<Equipo[]>(sesion, "/api/equipos");
        setVencidos(new Set(lista.map((vencido) => vencido.id)));
        setEquipos(todos);
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  return (
    <section aria-labelledby="prestamos-mostrador">
      <h2 id="prestamos-mostrador">Mostrador de IT</h2>
      {equipos && (
        <Tabla
          etiqueta="Equipos del mostrador"
          columnas={COLUMNAS}
          filas={equipos.map((equipo) => {
            const vencido = equipo.estado === "prestado" && vencidos.has(equipo.id);
            return {
              id: equipo.id,
              nombre: equipo.nombre,
              estado: (
                <EtiquetaEstado
                  texto={vencido ? "prestado (vencido)" : equipo.estado}
                  tono={vencido ? "error" : equipo.estado === "disponible" ? "exito" : "neutro"}
                />
              ),
              persona: equipo.persona ?? "",
              devolucion: equipo.devolucion ?? "",
            };
          })}
          vacia="No hay equipos dados de alta."
        />
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
