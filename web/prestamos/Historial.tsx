import { useCallback, useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Formulario, Selector, Tabla } from "../kit/index.js";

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

interface PrestamoHistorial {
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

const mensaje = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Historial de un equipo (spec/contextos/prestamos/pantallas.md, «prestamos-historial»): solo para IT. Al abrirla lee
 * GET /api/prestamos/vencidos, la operación que dice que la persona es de IT, y GET /api/equipos, con los equipos para
 * elegir uno. Al elegirlo (sin elección, el primero) lee GET /api/equipos/{id}/historial y enseña sus préstamos, del más
 * reciente al más antiguo, con la persona, la devolución y el estado, en el orden en que los da la API (HU-SEG-02). Si
 * la API falla, enseña su mensaje tal cual, por ejemplo «No existe el equipo» o «Solo IT puede hacer esto.».
 */
export function Historial({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [equipoId, setEquipoId] = useState<string | null>(null);
  // La respuesta del historial con el equipo al que corresponde: solo se enseña la del equipo elegido.
  const [consulta, setConsulta] = useState<{ id: string; prestamos?: PrestamoHistorial[]; error?: string } | null>(null);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then(setVencidos)
      .catch((motivo: unknown) => {
        setError(mensaje(motivo));
      });
  }, [sesion]);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(mensaje(motivo));
      });
  }, [sesion]);

  // Sin elección, el primer equipo.
  const elegido = (equipos ?? []).some((e) => e.id === equipoId) ? equipoId : (equipos?.[0]?.id ?? null);

  const consultar = useCallback(
    (id: string | null) => {
      if (!id) return;
      api<PrestamoHistorial[]>(sesion, `/api/equipos/${encodeURIComponent(id)}/historial`)
        .then((prestamos) => {
          setConsulta({ id, prestamos });
        })
        .catch((motivo: unknown) => {
          setConsulta({ id, error: mensaje(motivo) });
        });
    },
    [sesion],
  );

  useEffect(() => {
    consultar(elegido);
  }, [consultar, elegido]);

  const historial = consulta?.id === elegido ? (consulta.prestamos ?? null) : null;
  const errorHistorial = consulta?.id === elegido ? (consulta.error ?? null) : null;

  return (
    <section aria-labelledby="prestamos-historial">
      <h2 id="prestamos-historial">Historial de un equipo</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <>
          <h3>Equipos</h3>
          <Tabla
            etiqueta="Equipos"
            operacion="prestamos.listarEquipos"
            columnas={[
              { id: "nombre", titulo: "Equipo" },
              { id: "estado", titulo: "Estado" },
              { id: "persona", titulo: "Persona" },
              { id: "devolucion", titulo: "Devolución" },
            ]}
            filas={equipos.map((e) => ({
              id: e.id,
              nombre: e.nombre,
              estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
              persona: e.persona ?? "",
              devolucion: e.devolucion ?? "",
            }))}
            vacia="No hay equipos."
          />
          <h3>Consultar el historial</h3>
          <Formulario
            etiqueta="Consultar el historial"
            alEnviar={() => {
              consultar(elegido);
            }}
          >
            <Selector
              etiqueta="Equipo"
              nombre="id"
              opciones={equipos.map((e) => ({ id: e.id, texto: e.nombre }))}
              valor={elegido}
              alCambiar={setEquipoId}
              textoVacio="No hay equipos"
            />
            <Boton variante="primario" enviar desactivado={!elegido}>
              Ver el historial
            </Boton>
          </Formulario>
          {errorHistorial && <Aviso tipo="error">{errorHistorial}</Aviso>}
          {historial && (
            <Tabla
              etiqueta="Historial del equipo"
              operacion="prestamos.verHistorial"
              columnas={[
                { id: "persona", titulo: "Persona" },
                { id: "devolucion", titulo: "Devolución" },
                { id: "estado", titulo: "Estado" },
              ]}
              filas={historial.map((p, i) => ({
                id: String(i),
                persona: p.persona,
                devolucion: p.devolucion,
                estado: <EtiquetaEstado texto={p.estado} tono={p.estado === "devuelto" ? "exito" : "neutro"} />,
              }))}
              vacia="Este equipo no ha tenido préstamos."
            />
          )}
        </>
      )}
      {vencidos && (
        <>
          <h3>Préstamos vencidos</h3>
          <Tabla
            etiqueta="Préstamos vencidos"
            operacion="prestamos.listarVencidos"
            columnas={[
              { id: "nombre", titulo: "Equipo" },
              { id: "persona", titulo: "Persona" },
              { id: "devolucion", titulo: "Devolución" },
            ]}
            filas={vencidos.map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }))}
            vacia="No hay préstamos vencidos."
          />
        </>
      )}
    </section>
  );
}
