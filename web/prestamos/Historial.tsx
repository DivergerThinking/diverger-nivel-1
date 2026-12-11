import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Formulario, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
}

interface EntradaHistorial {
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

const COLUMNAS = [
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
  { id: "estado", titulo: "Estado" },
];

/**
 * Historial de un equipo (pantalla prestamos-historial): solo IT. Primero GET /api/prestamos/vencidos, que responde 403 a
 * quien no es de IT (HU-ACC-02); después los equipos de GET /api/equipos. IT elige uno y ve sus préstamos con
 * GET /api/equipos/{id}/historial, en el orden de la API: del más reciente al más antiguo (HU-SEG-02).
 */
export function Historial({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [historial, setHistorial] = useState<{ nombre: string; entradas: EntradaHistorial[] } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<unknown[]>(sesion, "/api/prestamos/vencidos")
      .then(() => api<Equipo[]>(sesion, "/api/equipos"))
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  const lista = equipos ?? [];
  // Sin elegir, el primero: así siempre hay un equipo en el formulario.
  const equipoId = elegido !== null && lista.some((equipo) => equipo.id === elegido) ? elegido : (lista[0]?.id ?? null);

  const verHistorial = () => {
    const equipo = lista.find((otro) => otro.id === equipoId);
    if (!equipo) return;
    setEnviando(true);
    setError(null);
    setHistorial(null);
    api<EntradaHistorial[]>(sesion, `/api/equipos/${encodeURIComponent(equipo.id)}/historial`)
      .then((entradas) => {
        setHistorial({ nombre: equipo.nombre, entradas });
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  return (
    <section aria-labelledby="prestamos-historial">
      <h2 id="prestamos-historial">Historial de un equipo</h2>
      {equipos && equipos.length === 0 && <Aviso tipo="info">No hay equipos dados de alta.</Aviso>}
      {equipos && equipos.length > 0 && (
        <Formulario etiqueta="Ver el historial de un equipo" alEnviar={verHistorial}>
          <Selector
            etiqueta="Equipo"
            opciones={equipos.map((equipo) => ({ id: equipo.id, texto: equipo.nombre }))}
            valor={equipoId}
            alCambiar={setElegido}
          />
          <Boton variante="primario" enviar desactivado={enviando}>
            Ver historial
          </Boton>
        </Formulario>
      )}
      {historial && (
        <Tabla
          etiqueta={`Historial de «${historial.nombre}»`}
          columnas={COLUMNAS}
          filas={historial.entradas.map((entrada, posicion) => ({
            id: String(posicion),
            persona: entrada.persona,
            devolucion: entrada.devolucion,
            estado: <EtiquetaEstado texto={entrada.estado} tono={entrada.estado === "devuelto" ? "exito" : "neutro"} />,
          }))}
          vacia="Este equipo no ha tenido préstamos."
        />
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
