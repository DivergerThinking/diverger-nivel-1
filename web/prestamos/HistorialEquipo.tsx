import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Tabla, type Fila } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
}

interface EntradaHistorial {
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

const COLUMNAS_EQUIPOS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "accion", titulo: "Acción" },
];

const COLUMNAS_HISTORIAL = [
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
  { id: "estado", titulo: "Estado" },
];

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * IT elige un equipo de la lista (GET /api/equipos) y consulta su historial (GET /api/equipos/{id}/historial): sus
 * préstamos del más reciente al más antiguo como los da la API, con la persona, la fecha de devolución y el estado
 * (reservado, prestado o devuelto). Si la API falla, su mensaje.
 */
export function HistorialEquipo({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [elegido, setElegido] = useState<Equipo | null>(null);
  const [historial, setHistorial] = useState<EntradaHistorial[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [consultando, setConsultando] = useState(false);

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

  const consultar = (equipo: Equipo) => {
    setElegido(equipo);
    setHistorial(null);
    setError(null);
    setConsultando(true);
    api<EntradaHistorial[]>(sesion, `/api/equipos/${encodeURIComponent(equipo.id)}/historial`)
      .then((entradas) => {
        setHistorial(entradas);
      })
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      })
      .finally(() => {
        setConsultando(false);
      });
  };

  const filasEquipos: Fila[] = (equipos ?? []).map((e) => ({
    id: e.id,
    nombre: e.nombre,
    accion: (
      <Boton
        desactivado={consultando}
        alPulsar={() => {
          consultar(e);
        }}
      >
        Ver el historial
      </Boton>
    ),
  }));

  const filasHistorial: Fila[] = (historial ?? []).map((h, i) => ({
    id: String(i),
    persona: h.persona,
    devolucion: h.devolucion,
    estado: <EtiquetaEstado texto={h.estado} tono={h.estado === "devuelto" ? "exito" : "neutro"} />,
  }));

  return (
    <section aria-labelledby="prestamos-historial">
      <h2 id="prestamos-historial">Historial de un equipo</h2>
      {equipos && <Tabla etiqueta="Equipos" columnas={COLUMNAS_EQUIPOS} filas={filasEquipos} vacia="No hay equipos dados de alta." />}
      {elegido && historial && (
        <Tabla
          etiqueta={`Historial de «${elegido.nombre}»`}
          columnas={COLUMNAS_HISTORIAL}
          filas={filasHistorial}
          vacia={`«${elegido.nombre}» no se ha prestado nunca.`}
        />
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
