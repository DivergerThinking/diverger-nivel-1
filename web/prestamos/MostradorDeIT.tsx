import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Tabla } from "../kit/index.js";

interface EquipoConEstado {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

const COLUMNAS = [
  { id: "nombre", titulo: "Nombre" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
  { id: "accion", titulo: "Acción" },
];

/** Enseña los equipos de GET /api/equipos a IT en una tabla. Un equipo reservado se entrega con POST /api/equipos/{id}/entrega,
 * y la fila pasa a prestado con la misma persona y devolución. Un equipo disponible se presta en el mostrador con la persona
 * y la fecha de devolución de los campos de arriba, con POST /api/equipos/{id}/prestamo. Un equipo prestado se apunta como
 * devuelto con POST /api/equipos/{id}/devolucion, y la fila pasa a disponible sin persona ni devolución. Si la API falla, enseña su mensaje
 * con el Aviso del sistema de diseño (web/kit/, ADR 0058 del harness). */
export function MostradorDeIT({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<EquipoConEstado[] | null>(null);
  const [persona, setPersona] = useState("");
  const [devolucion, setDevolucion] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<EquipoConEstado[]>(sesion, "/api/equipos")
      .then((lista) => {
        setEquipos(lista);
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  const entregar = (id: string) => {
    setError(null);
    api<EquipoConEstado>(sesion, `/api/equipos/${encodeURIComponent(id)}/entrega`, { metodo: "POST" })
      .then((entregado) => {
        setEquipos((actuales) => actuales?.map((equipo) => (equipo.id === entregado.id ? entregado : equipo)) ?? null);
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  };

  const devolver = (id: string) => {
    setError(null);
    api<EquipoConEstado>(sesion, `/api/equipos/${encodeURIComponent(id)}/devolucion`, { metodo: "POST" })
      .then((devuelto) => {
        setEquipos((actuales) => actuales?.map((equipo) => (equipo.id === devuelto.id ? devuelto : equipo)) ?? null);
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  };

  const prestar = (id: string) => {
    setError(null);
    api<EquipoConEstado>(sesion, `/api/equipos/${encodeURIComponent(id)}/prestamo`, {
      metodo: "POST",
      cuerpo: { persona, devolucion },
    })
      .then((prestado) => {
        setEquipos((actuales) => actuales?.map((equipo) => (equipo.id === prestado.id ? prestado : equipo)) ?? null);
        setPersona("");
        setDevolucion("");
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  };

  return (
    <section aria-labelledby="mostrador-de-it">
      <h2 id="mostrador-de-it">Mostrador de IT</h2>
      <Campo etiqueta="Persona que se lleva el equipo" tipo="email" valor={persona} alCambiar={setPersona} obligatorio />
      <Campo etiqueta="Fecha de devolución" tipo="date" valor={devolucion} alCambiar={setDevolucion} obligatorio />
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos para el mostrador"
          columnas={COLUMNAS}
          vacia="No hay equipos dados de alta."
          filas={equipos.map((equipo) => ({
            id: equipo.id,
            nombre: equipo.nombre,
            estado: (
              <EtiquetaEstado texto={equipo.estado} tono={equipo.estado === "disponible" ? "exito" : "neutro"} />
            ),
            persona: equipo.persona ?? "",
            devolucion: equipo.devolucion ?? "",
            accion:
              equipo.estado === "reservado" ? (
                <Boton variante="primario" alPulsar={() => {
                  entregar(equipo.id);
                }}>
                  Entregar
                </Boton>
              ) : equipo.estado === "disponible" ? (
                <Boton variante="secundario" alPulsar={() => {
                  prestar(equipo.id);
                }}>
                  Prestar
                </Boton>
              ) : (
                <Boton variante="secundario" alPulsar={() => {
                  devolver(equipo.id);
                }}>
                  Apuntar devolución
                </Boton>
              ),
          }))}
        />
      )}
    </section>
  );
}
