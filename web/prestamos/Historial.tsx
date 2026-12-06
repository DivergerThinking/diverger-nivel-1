import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
}

interface EntradaHistorial {
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/** Historial de un equipo (spec/contextos/prestamos/pantallas.md, HU-SEG-02): con la sesión de Google, pide
 * GET /api/equipos y enseña la lista de equipos. IT elige uno y la pantalla pide GET /api/equipos/{id}/historial y enseña
 * sus préstamos en el orden de la API, del más reciente al más antiguo, con la persona, la fecha de devolución y el
 * estado. Si la API falla, enseña su mensaje tal cual. */
export function Historial({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<Equipo | null>(null);
  const [entradas, setEntradas] = useState<EntradaHistorial[] | null>(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    let vigente = true;
    api<Equipo[]>(sesion, "/api/equipos")
      .then((lista) => {
        if (vigente) setEquipos(lista);
      })
      .catch((motivo: unknown) => {
        if (vigente) setError(mensajeDe(motivo));
      });
    return () => {
      vigente = false;
    };
  }, [sesion]);

  function verHistorial(equipo: Equipo) {
    setElegido(equipo);
    setEntradas(null);
    setError(null);
    setCargando(true);
    void api<EntradaHistorial[]>(sesion, `/api/equipos/${encodeURIComponent(equipo.id)}/historial`)
      .then((lista) => {
        setEntradas(lista);
      })
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      })
      .finally(() => {
        setCargando(false);
      });
  }

  return (
    <section aria-labelledby="prestamos-historial">
      <h2 id="prestamos-historial">Historial de un equipo</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos"
          columnas={[
            { id: "nombre", titulo: "Equipo" },
            { id: "accion", titulo: "Acción" },
          ]}
          filas={equipos.map((e) => ({
            id: e.id,
            nombre: e.nombre,
            accion: (
              <Boton
                desactivado={cargando}
                alPulsar={() => {
                  verHistorial(e);
                }}
              >
                Ver el historial
              </Boton>
            ),
          }))}
          vacia="Todavía no hay equipos."
        />
      )}
      {elegido && entradas && (
        <Tabla
          etiqueta={`Historial de «${elegido.nombre}»`}
          columnas={[
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
            { id: "estado", titulo: "Estado" },
          ]}
          filas={entradas.map((e, i) => ({
            id: String(i),
            persona: e.persona,
            devolucion: e.devolucion,
            estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "devuelto" ? "exito" : "neutro"} />,
          }))}
          vacia={`«${elegido.nombre}» todavía no ha tenido préstamos.`}
        />
      )}
    </section>
  );
}
