import { useEffect, useState } from "react";
import { api, ErrorDeLaApi, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

const mensaje = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Equipos (prestamos-equipos, HU-ACC-01, HU-INV-02, HU-PRE-01, HU-PRE-06): cualquier persona con la sesión iniciada ve los equipos
 * de GET /api/equipos con su nombre y estado y, si están reservados o prestados, la persona y la fecha de devolución. En
 * un equipo disponible escribe la fecha de devolución y lo pide (POST /api/equipos/{id}/solicitud), y queda reservado a
 * su nombre. Si la API falla, su mensaje tal cual; con un 409 porque otra petición se lo ha llevado a la vez, la lista se
 * vuelve a leer y enseña el equipo a nombre de quien lo tiene (HU-PRE-05).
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
        setError(mensaje(motivo));
      });
  }, [sesion]);

  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible");
  const id = disponibles.some((e) => e.id === elegido) ? elegido : (disponibles[0]?.id ?? null);

  function pedir() {
    if (!id) return;
    setEnviando(true);
    setErrorSolicitud(null);
    setReservado(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(id)}/solicitud`, { metodo: "POST", cuerpo: devolucion ? { devolucion } : {} })
      .then((equipo) => {
        setReservado(equipo);
        setEquipos((actuales) => (actuales ?? []).map((e) => (e.id === equipo.id ? equipo : e)));
        setDevolucion("");
      })
      .catch((motivo: unknown) => {
        setErrorSolicitud(mensaje(motivo));
        // Otra petición se lo ha llevado a la vez (HU-PRE-05): se vuelve a leer la lista para ver a nombre de quién está.
        if (motivo instanceof ErrorDeLaApi && motivo.status === 409) {
          api<Equipo[]>(sesion, "/api/equipos").then(setEquipos, (error: unknown) => {
            setError(mensaje(error));
          });
        }
      })
      .finally(() => {
        setEnviando(false);
      });
  }

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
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
      {equipos && disponibles.length > 0 && (
        <Formulario etiqueta="Pedir un equipo" operacion="prestamos.solicitarEquipo" alEnviar={pedir}>
          <Selector
            etiqueta="Equipo"
            nombre="id"
            opciones={disponibles.map((e) => ({ id: e.id, texto: e.nombre }))}
            valor={id}
            alCambiar={setElegido}
          />
          <Campo etiqueta="Fecha de devolución" nombre="devolucion" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
          <Boton variante="primario" enviar desactivado={enviando}>
            Pedir
          </Boton>
        </Formulario>
      )}
      {errorSolicitud && <Aviso tipo="error">{errorSolicitud}</Aviso>}
      {reservado && (
        <Aviso tipo="exito">
          {`«${reservado.nombre}» queda reservado a tu nombre hasta el ${reservado.devolucion ?? ""}. Recógelo en IT.`}
        </Aviso>
      )}
    </section>
  );
}
