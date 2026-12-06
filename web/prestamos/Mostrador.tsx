import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/** Mostrador de IT (spec/contextos/prestamos/pantallas.md, HU-PRE-02): con la sesión de Google, pide GET /api/equipos y
 * enseña cada equipo con su estado, persona y fecha de devolución. En un equipo reservado, IT lo entrega con
 * POST /api/equipos/{id}/entrega y pasa a prestado. Si la API falla, enseña su mensaje tal cual. */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [entregado, setEntregado] = useState<Equipo | null>(null);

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

  function entregar(equipo: Equipo) {
    setEnviando(true);
    setError(null);
    setEntregado(null);
    void api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(equipo.id)}/entrega`, { metodo: "POST" })
      .then((prestado) => {
        setEquipos((lista) => lista?.map((e) => (e.id === prestado.id ? prestado : e)) ?? null);
        setEntregado(prestado);
      })
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  }

  return (
    <section aria-labelledby="prestamos-mostrador">
      <h2 id="prestamos-mostrador">Mostrador de IT</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {entregado && (
        <Aviso tipo="exito">
          Equipo «{entregado.nombre}» entregado a {entregado.persona} hasta el {entregado.devolucion}.
        </Aviso>
      )}
      {equipos && (
        <Tabla
          etiqueta="Equipos del mostrador"
          columnas={[
            { id: "nombre", titulo: "Equipo" },
            { id: "estado", titulo: "Estado" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
            { id: "accion", titulo: "Acción" },
          ]}
          filas={equipos.map((e) => ({
            id: e.id,
            nombre: e.nombre,
            estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
            persona: e.persona ?? "",
            devolucion: e.devolucion ?? "",
            accion: e.estado === "reservado" ? <Boton
                  desactivado={enviando}
                  alPulsar={() => {
                    entregar(e);
                  }}
                >
                  Entregar
                </Boton> : "",
          }))}
          vacia="Todavía no hay equipos."
        />
      )}
    </section>
  );
}
