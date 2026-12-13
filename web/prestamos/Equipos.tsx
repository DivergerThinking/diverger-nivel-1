import { useEffect, useState } from "react";
import { api, ErrorDeLaApi, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, ListaVacia, Selector, Tabla } from "../kit/index.js";

/** Un equipo con su estado, como lo devuelve GET /api/equipos (Equipo del contrato de préstamos). */
interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

function mensajeDe(motivo: unknown): string {
  return motivo instanceof Error ? motivo.message : String(motivo);
}

/**
 * Equipos (spec/contextos/prestamos/pantallas.md, prestamos-equipos), para cualquiera con la sesión iniciada: la lista de
 * GET /api/equipos con el nombre y el estado de cada equipo y, si está reservado o prestado, la persona y la devolución.
 * En un equipo disponible, la persona escribe la fecha de devolución y lo pide con POST /api/equipos/{id}/solicitud
 * (HU-PRE-01). Si la API falla, enseña su mensaje tal cual; si otra persona se lo ha llevado a la vez (409), vuelve a
 * cargar la lista para enseñarlo a su nombre (HU-PRE-05).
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
        setError(mensajeDe(motivo));
      });
  }, [sesion]);

  const disponibles = (equipos ?? []).filter((equipo) => equipo.estado === "disponible");
  // Sin elegir nada, o si el elegido ya no está disponible, va el primero disponible.
  const id = disponibles.some((equipo) => equipo.id === elegido) ? elegido : (disponibles[0]?.id ?? null);

  function pedir() {
    if (!id) return;
    setEnviando(true);
    setErrorSolicitud(null);
    setReservado(null);
    void api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(id)}/solicitud`, { metodo: "POST", cuerpo: { devolucion } })
      .then((equipo) => {
        setReservado(equipo);
        setDevolucion("");
        setEquipos((anteriores) => (anteriores ?? []).map((otro) => (otro.id === equipo.id ? equipo : otro)));
      })
      .catch((motivo: unknown) => {
        setErrorSolicitud(mensajeDe(motivo));
        // 409: otra persona se ha llevado el equipo antes (HU-PRE-05). Se vuelve a pedir la lista para que lo vea a su
        // nombre y no lo pueda volver a elegir.
        if (motivo instanceof ErrorDeLaApi && motivo.status === 409) {
          api<Equipo[]>(sesion, "/api/equipos")
            .then(setEquipos)
            .catch(() => undefined);
        }
      })
      .finally(() => {
        setEnviando(false);
      });
  }

  return (
    <section aria-labelledby="prestamos-equipos-titulo">
      <h2 id="prestamos-equipos-titulo">Equipos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos"
          operacion="prestamos.listarEquipos"
          columnas={[
            { id: "nombre", titulo: "Nombre" },
            { id: "estado", titulo: "Estado" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
          ]}
          filas={equipos.map((equipo) => ({
            id: equipo.id,
            nombre: equipo.nombre,
            estado: <EtiquetaEstado texto={equipo.estado} tono={equipo.estado === "disponible" ? "exito" : "neutro"} />,
            persona: equipo.persona ?? "",
            devolucion: equipo.devolucion ?? "",
          }))}
          vacia="Todavía no hay equipos."
        />
      )}
      {equipos && equipos.length > 0 && (
        <>
          <h3>Pedir un equipo</h3>
          {disponibles.length > 0 ? (
            <Formulario etiqueta="Pedir un equipo" operacion="prestamos.solicitarEquipo" alEnviar={pedir}>
              <Selector
                etiqueta="Equipo"
                nombre="id"
                opciones={disponibles.map((equipo) => ({ id: equipo.id, texto: equipo.nombre }))}
                valor={id}
                alCambiar={setElegido}
              />
              <Campo etiqueta="Fecha de devolución" nombre="devolucion" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
              <Boton variante="primario" enviar desactivado={enviando}>
                Pedir
              </Boton>
            </Formulario>
          ) : (
            <ListaVacia mensaje="Ahora no hay ningún equipo disponible." />
          )}
        </>
      )}
      {errorSolicitud && <Aviso tipo="error">{errorSolicitud}</Aviso>}
      {reservado && <Aviso tipo="exito">{`«${reservado.nombre}» queda reservado a tu nombre hasta el ${reservado.devolucion ?? ""}. IT te lo entregará.`}</Aviso>}
    </section>
  );
}
