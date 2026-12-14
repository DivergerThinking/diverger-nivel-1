import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Formulario, ListaVacia, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Gestión de préstamos (pantalla «prestamos-gestion», solo IT): los equipos de GET /api/equipos con su nombre, estado,
 * persona y devolución. IT elige un equipo reservado y lo entrega con POST /api/equipos/{id}/entrega, y pasa a prestado
 * con la persona y la fecha de la solicitud (HU-PRE-02). Si la API falla, enseña su mensaje tal cual.
 */
export function Gestion({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recargas, setRecargas] = useState(0);
  const [elegido, setElegido] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [errorEntrega, setErrorEntrega] = useState<string | null>(null);
  const [entregado, setEntregado] = useState<Equipo | null>(null);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      });
  }, [sesion, recargas]);

  const reservados = (equipos ?? []).filter((e) => e.estado === "reservado");
  const id = reservados.some((e) => e.id === elegido) ? elegido : (reservados[0]?.id ?? null);

  const entregar = () => {
    if (!id) return;
    setEnviando(true);
    setErrorEntrega(null);
    setEntregado(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(id)}/entrega`, { metodo: "POST" })
      .then((equipo) => {
        setEntregado(equipo);
        setRecargas((n) => n + 1);
      })
      .catch((motivo: unknown) => {
        setErrorEntrega(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  return (
    <section aria-labelledby="prestamos-gestion">
      <h2 id="prestamos-gestion">Gestión de préstamos</h2>
      {equipos && (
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
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <>
          <h3>Entregar un equipo reservado</h3>
          {reservados.length > 0 ? (
            <Formulario etiqueta="Entregar un equipo" operacion="prestamos.entregarEquipo" alEnviar={entregar}>
              <Selector
                etiqueta="Equipo reservado"
                nombre="id"
                opciones={reservados.map((e) => ({ id: e.id, texto: `${e.nombre} (${e.persona ?? ""}, hasta el ${e.devolucion ?? ""})` }))}
                valor={id}
                alCambiar={setElegido}
              />
              <Boton variante="primario" enviar desactivado={enviando}>
                Entregar
              </Boton>
            </Formulario>
          ) : (
            <ListaVacia mensaje="No hay equipos reservados para entregar." />
          )}
          {errorEntrega && <Aviso tipo="error">{errorEntrega}</Aviso>}
          {entregado && (
            <Aviso tipo="exito">
              Has entregado el {entregado.nombre} a {entregado.persona}: queda prestado hasta el {entregado.devolucion}.
            </Aviso>
          )}
        </>
      )}
    </section>
  );
}
