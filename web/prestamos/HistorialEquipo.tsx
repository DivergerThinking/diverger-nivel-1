import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Formulario, Selector, Tabla, type Fila } from "../kit/index.js";

interface EquipoDeLaLista {
  id: string;
  nombre: string;
}

interface EntradaDelHistorial {
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

const ETIQUETA: Record<EntradaDelHistorial["estado"], { texto: string; tono: "exito" | "neutro" | "error" }> = {
  reservado: { texto: "Reservado", tono: "neutro" },
  prestado: { texto: "Prestado", tono: "error" },
  devuelto: { texto: "Devuelto", tono: "exito" },
};

const COLUMNAS = [
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
  { id: "estado", titulo: "Estado" },
];

function filaDe(entrada: EntradaDelHistorial, indice: number): Fila {
  const etiqueta = ETIQUETA[entrada.estado];
  return {
    id: `${indice}`,
    persona: entrada.persona,
    devolucion: entrada.devolucion,
    estado: <EtiquetaEstado texto={etiqueta.texto} tono={etiqueta.tono} />,
  };
}

/**
 * El historial de un equipo (HU-SEG-02): IT elige un equipo de la lista y ve sus préstamos, del más reciente al más antiguo,
 * con GET /api/equipos/{id}/historial. Solo la ve IT (ver index.tsx). Si la API falla, enseña su mensaje tal cual con el Aviso
 * del sistema de diseño (web/kit/, ADR 0058 del harness).
 */
export function HistorialEquipo({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<EquipoDeLaLista[] | null>(null);
  const [equipo, setEquipo] = useState<string | null>(null);
  const [historial, setHistorial] = useState<EntradaDelHistorial[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<EquipoDeLaLista[]>(sesion, "/api/equipos").then(setEquipos, (motivo: unknown) => {
      setError(motivo instanceof Error ? motivo.message : String(motivo));
    });
  }, [sesion]);

  const consultar = () => {
    if (equipo === null) return;
    setError(null);
    setHistorial(null);
    api<EntradaDelHistorial[]>(sesion, `/api/equipos/${equipo}/historial`).then(setHistorial, (motivo: unknown) => {
      setError(motivo instanceof Error ? motivo.message : String(motivo));
    });
  };

  return (
    <section aria-labelledby="prestamos-historial">
      <h2 id="prestamos-historial">Historial de un equipo</h2>
      {equipos && (
        <Formulario etiqueta="Consultar el historial de un equipo" alEnviar={consultar}>
          <Selector
            etiqueta="Equipo"
            opciones={equipos.map((e) => ({ id: e.id, texto: e.nombre }))}
            valor={equipo}
            alCambiar={(elegido) => {
              setEquipo(elegido);
              setHistorial(null);
            }}
            obligatorio
          />
          <Boton variante="primario" enviar desactivado={equipo === null}>
            Ver historial
          </Boton>
        </Formulario>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {historial && (
        <Tabla etiqueta="Historial del equipo" columnas={COLUMNAS} filas={historial.map(filaDe)} vacia="Este equipo no tiene préstamos." />
      )}
    </section>
  );
}
