import { useCallback, useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, Formulario, Selector, Tabla, type Fila } from "../kit/index.js";

/** Un equipo como lo da GET /api/equipos: disponible sin persona ni devolucion; reservado o prestado, con las dos. */
export interface Equipo {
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
];

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Pantalla «prestamos-equipos» (spec/contextos/prestamos/pantallas.md): el correo de la sesión y todos los equipos
 * con su estado, de prestamos.listarEquipos, y el formulario para pedir uno disponible con prestamos.solicitarEquipo.
 * Si la API falla, enseña su mensaje tal cual.
 */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [equipoId, setEquipoId] = useState<string | null>(null);
  const [devolucion, setDevolucion] = useState("");
  const [reservado, setReservado] = useState<Equipo | null>(null);
  const [errorSolicitud, setErrorSolicitud] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(
    () =>
      api<Equipo[]>(sesion, "/api/equipos")
        .then((lista) => {
          setEquipos(lista);
          setError(null);
        })
        .catch((motivo: unknown) => {
          setError(mensajeDe(motivo));
        }),
    [sesion],
  );

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const pedir = () => {
    setReservado(null);
    if (!equipoId) {
      setErrorSolicitud("Elige el equipo disponible que quieres pedir.");
      return;
    }
    setEnviando(true);
    setErrorSolicitud(null);
    void api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(equipoId)}/solicitud`, { metodo: "POST", cuerpo: { devolucion } })
      .then((equipo) => {
        setReservado(equipo);
        setEquipoId(null);
        setDevolucion("");
      })
      .catch((motivo: unknown) => {
        setErrorSolicitud(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
        // La tabla se actualiza siempre: si otra persona se ha adelantado, se ve a su nombre.
        void cargar();
      });
  };

  const filas: Fila[] = (equipos ?? []).map((e) => ({
    id: e.id,
    nombre: e.nombre,
    estado: e.estado,
    persona: e.persona ?? "",
    devolucion: e.devolucion ?? "",
  }));
  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible").map((e) => ({ id: e.id, texto: e.nombre }));

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      <p>Has entrado como {sesion.persona.email}.</p>
      {equipos && <Tabla etiqueta="Equipos" operacion="prestamos.listarEquipos" columnas={COLUMNAS} filas={filas} vacia="No hay equipos dados de alta." />}
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Formulario etiqueta="Pedir un equipo" operacion="prestamos.solicitarEquipo" alEnviar={pedir}>
        <Selector etiqueta="Equipo" nombre="id" opciones={disponibles} valor={equipoId} alCambiar={setEquipoId} textoVacio="Elige un equipo disponible" />
        <Campo etiqueta="Fecha de devolución" nombre="devolucion" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
        <Boton variante="primario" enviar desactivado={enviando}>
          Pedir
        </Boton>
      </Formulario>
      {reservado && (
        <Aviso tipo="exito">
          «{reservado.nombre}» queda reservado a tu nombre hasta el {reservado.devolucion}.
        </Aviso>
      )}
      {errorSolicitud && <Aviso tipo="error">{errorSolicitud}</Aviso>}
    </section>
  );
}
