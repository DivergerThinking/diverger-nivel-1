import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Tabla, type Fila } from "../kit/index.js";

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
  { id: "accion", titulo: "Acción" },
];

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * IT ve los equipos con su estado, persona y fecha de devolución (GET /api/equipos) y, en cada uno, la acción que
 * corresponde a su estado: un equipo reservado lo entrega (POST /api/equipos/{id}/entrega) y pasa a prestado con la
 * misma persona y fecha. Si la API falla, su mensaje.
 */
export function GestionPrestamos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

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

  const actualizar = (equipo: Equipo) => {
    setEquipos((lista) => (lista ?? []).map((e) => (e.id === equipo.id ? equipo : e)));
  };

  const entregar = (elegido: Equipo) => {
    setEnviando(true);
    setError(null);
    setHecho(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(elegido.id)}/entrega`, { metodo: "POST" })
      .then((equipo) => {
        actualizar(equipo);
        setHecho(`«${equipo.nombre}» entregado a ${equipo.persona ?? ""} hasta el ${equipo.devolucion ?? ""}.`);
      })
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const accion = (e: Equipo) => {
    if (e.estado === "reservado") {
      return (
        <Boton
          variante="primario"
          desactivado={enviando}
          alPulsar={() => {
            entregar(e);
          }}
        >
          Entregar
        </Boton>
      );
    }
    return "";
  };

  const filas: Fila[] = (equipos ?? []).map((e) => ({
    id: e.id,
    nombre: e.nombre,
    estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
    persona: e.persona ?? "",
    devolucion: e.devolucion ?? "",
    accion: accion(e),
  }));

  return (
    <section aria-labelledby="prestamos-gestion">
      <h2 id="prestamos-gestion">Gestión de préstamos</h2>
      {equipos && <Tabla etiqueta="Gestión de préstamos" columnas={COLUMNAS} filas={filas} vacia="No hay equipos dados de alta." />}
      {hecho && <Aviso tipo="exito">{hecho}</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
