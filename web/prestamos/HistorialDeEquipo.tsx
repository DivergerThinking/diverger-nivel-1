import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
}

interface Entrada {
  persona: string;
  devolucion: string;
  estado: string;
}

const COLUMNAS_EQUIPOS = [
  { id: "nombre", titulo: "Nombre" },
  { id: "accion", titulo: "Acción" },
];

const COLUMNAS_HISTORIAL = [
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
  { id: "estado", titulo: "Estado" },
];

/** Enseña los equipos de GET /api/equipos en una tabla. IT elige uno con «Ver historial» y se enseña su historial, con
 * GET /api/equipos/{id}/historial: sus préstamos del más reciente al más antiguo, con persona, devolución y estado. Si la API
 * falla, enseña su mensaje con el Aviso del sistema de diseño (web/kit/, ADR 0058 del harness). */
export function HistorialDeEquipo({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [elegido, setElegido] = useState<Equipo | null>(null);
  const [historial, setHistorial] = useState<Entrada[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then((lista) => {
        setEquipos(lista);
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  const consultar = (equipo: Equipo) => {
    setError(null);
    setElegido(equipo);
    setHistorial(null);
    api<Entrada[]>(sesion, `/api/equipos/${encodeURIComponent(equipo.id)}/historial`)
      .then((lista) => {
        setHistorial(lista);
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  };

  return (
    <section aria-labelledby="historial-de-equipo">
      <h2 id="historial-de-equipo">Historial de un equipo</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos"
          columnas={COLUMNAS_EQUIPOS}
          vacia="No hay equipos dados de alta."
          filas={equipos.map((equipo) => ({
            id: equipo.id,
            nombre: equipo.nombre,
            accion: (
              <Boton variante="secundario" alPulsar={() => {
                consultar(equipo);
              }}>
                Ver historial
              </Boton>
            ),
          }))}
        />
      )}
      {elegido && historial && (
        <Tabla
          etiqueta={`Historial de ${elegido.nombre}`}
          columnas={COLUMNAS_HISTORIAL}
          vacia="Este equipo no tiene préstamos."
          filas={historial.map((entrada, indice) => ({
            id: String(indice),
            persona: entrada.persona,
            devolucion: entrada.devolucion,
            estado: entrada.estado,
          }))}
        />
      )}
    </section>
  );
}
