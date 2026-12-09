import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
}

interface LineaHistorial {
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

const mensajeDe = (motivo: unknown): string => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Enseña los equipos (GET /api/equipos) y, del que elige IT, su historial (GET /api/equipos/{id}/historial), del más
 * reciente al más antiguo; si la API falla, enseña su mensaje tal cual.
 */
export function Historial({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<Equipo | null>(null);
  const [lineas, setLineas] = useState<LineaHistorial[] | null>(null);
  const [errorDeHistorial, setErrorDeHistorial] = useState<string | null>(null);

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

  const elegir = (equipo: Equipo) => {
    setElegido(equipo);
    setLineas(null);
    setErrorDeHistorial(null);
    api<LineaHistorial[]>(sesion, `/api/equipos/${encodeURIComponent(equipo.id)}/historial`)
      .then(setLineas)
      .catch((motivo: unknown) => {
        setErrorDeHistorial(mensajeDe(motivo));
      });
  };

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
                alPulsar={() => {
                  elegir(e);
                }}
              >{`Ver historial de ${e.nombre}`}</Boton>
            ),
          }))}
          vacia="No hay equipos."
        />
      )}
      {errorDeHistorial && <Aviso tipo="error">{errorDeHistorial}</Aviso>}
      {elegido && lineas && (
        <Tabla
          etiqueta={`Historial de ${elegido.nombre}`}
          columnas={[
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
            { id: "estado", titulo: "Estado" },
          ]}
          filas={lineas.map((l, i) => ({ id: String(i), persona: l.persona, devolucion: l.devolucion, estado: l.estado }))}
          vacia="Este equipo no tiene préstamos."
        />
      )}
    </section>
  );
}
