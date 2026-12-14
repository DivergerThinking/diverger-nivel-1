import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, ListaVacia, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Equipos (pantalla «prestamos-equipos», cualquiera con sesión): la lista de equipos de GET /api/equipos con su nombre y
 * su estado y, si están reservados o prestados, la persona y la devolución. Sin sesión no se llega aquí: la aplicación
 * enseña antes el botón para entrar con Google (HU-ACC-01). La persona elige un equipo disponible y lo pide con su fecha
 * de devolución con POST /api/equipos/{id}/solicitud (HU-PRE-01). Si la API falla, enseña su mensaje tal cual.
 */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recargas, setRecargas] = useState(0);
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
  }, [sesion, recargas]);

  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible");
  const id = disponibles.some((e) => e.id === elegido) ? elegido : (disponibles[0]?.id ?? null);

  const pedir = () => {
    if (!id) return;
    setEnviando(true);
    setErrorSolicitud(null);
    setReservado(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(id)}/solicitud`, { metodo: "POST", cuerpo: { devolucion } })
      .then((equipo) => {
        setReservado(equipo);
        setDevolucion("");
        setRecargas((n) => n + 1);
      })
      .catch((motivo: unknown) => {
        setErrorSolicitud(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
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
          <h3>Pedir un equipo</h3>
          {disponibles.length > 0 ? (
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
          ) : (
            <ListaVacia mensaje="No hay equipos disponibles para pedir." />
          )}
          {errorSolicitud && <Aviso tipo="error">{errorSolicitud}</Aviso>}
          {reservado && (
            <Aviso tipo="exito">
              Has pedido el {reservado.nombre}: queda reservado a tu nombre hasta el {reservado.devolucion}.
            </Aviso>
          )}
        </>
      )}
    </section>
  );
}
