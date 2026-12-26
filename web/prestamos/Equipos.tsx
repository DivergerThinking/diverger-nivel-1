import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, Formulario, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

/**
 * Equipos (spec/contextos/prestamos/pantallas.md, «prestamos-equipos»), para cualquier persona con la sesión iniciada:
 * al abrirla lee los equipos con GET /api/equipos y enseña su nombre y su estado y, si está reservado o prestado, su
 * persona y su devolución. La persona elige un equipo disponible, escribe la fecha de devolución y lo pide con
 * POST /api/equipos/{id}/solicitud; el equipo queda reservado a su nombre en la lista. Si la API falla, enseña su
 * mensaje tal cual.
 */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [devolucion, setDevolucion] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errorSolicitud, setErrorSolicitud] = useState<string | null>(null);
  const [reservado, setReservado] = useState<Equipo | null>(null);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible");
  // Sin elegir, o si el elegido ya no está disponible, se pide el primero disponible.
  const id = disponibles.some((e) => e.id === elegido) ? elegido : (disponibles[0]?.id ?? null);

  const pedir = () => {
    if (!id) return;
    setEnviando(true);
    setErrorSolicitud(null);
    setReservado(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(id)}/solicitud`, { metodo: "POST", cuerpo: { devolucion } })
      .then((equipo) => {
        setReservado(equipo);
        setEquipos((actuales) => (actuales ?? []).map((e) => (e.id === equipo.id ? equipo : e)));
        setDevolucion("");
      })
      .catch((motivo: unknown) => {
        setErrorSolicitud(motivo instanceof Error ? motivo.message : String(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <>
          <Tabla
            etiqueta="Equipos"
            operacion="prestamos.listarEquipos"
            columnas={[
              { id: "nombre", titulo: "Equipo" },
              { id: "estado", titulo: "Estado" },
              { id: "persona", titulo: "Persona" },
              { id: "devolucion", titulo: "Devolución" },
            ]}
            filas={equipos.map((e) => ({ id: e.id, nombre: e.nombre, estado: e.estado, persona: e.persona ?? "", devolucion: e.devolucion ?? "" }))}
            vacia="Todavía no hay equipos."
          />
          <Formulario etiqueta="Pedir un equipo" operacion="prestamos.pedirEquipo" alEnviar={pedir}>
            <Selector
              etiqueta="Equipo disponible"
              nombre="id"
              opciones={disponibles.map((e) => ({ id: e.id, texto: e.nombre }))}
              valor={id}
              alCambiar={setElegido}
              textoVacio="No hay equipos disponibles"
            />
            <Campo etiqueta="Fecha de devolución" nombre="devolucion" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
            <Boton variante="primario" enviar desactivado={enviando || !id}>
              Pedir
            </Boton>
          </Formulario>
          {errorSolicitud && <Aviso tipo="error">{errorSolicitud}</Aviso>}
          {reservado && (
            <Aviso tipo="exito">
              {`${reservado.nombre} queda reservado a tu nombre hasta el ${reservado.devolucion ?? ""}. Recógelo en IT.`}
            </Aviso>
          )}
        </>
      )}
    </section>
  );
}
