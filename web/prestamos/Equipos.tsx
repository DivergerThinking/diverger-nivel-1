import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, Tabla, type Fila } from "../kit/index.js";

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
 * Quien ha entrado con su cuenta de Google ve los equipos con su estado (GET /api/equipos) y, si están reservados o
 * prestados, la persona y la fecha de devolución. Un equipo disponible lo pide con la fecha en que lo devolverá
 * (POST /api/equipos/{id}/solicitud) y queda reservado a su nombre. Si la API falla, su mensaje.
 */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<Equipo | null>(null);
  const [devolucion, setDevolucion] = useState("");
  const [reservado, setReservado] = useState<Equipo | null>(null);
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

  const elegir = (equipo: Equipo) => {
    setElegido(equipo);
    setDevolucion("");
    setError(null);
    setReservado(null);
  };

  const pedir = () => {
    if (!elegido) return;
    setEnviando(true);
    setError(null);
    setReservado(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(elegido.id)}/solicitud`, { metodo: "POST", cuerpo: { devolucion } })
      .then((equipo) => {
        setReservado(equipo);
        setEquipos((lista) => (lista ?? []).map((e) => (e.id === equipo.id ? equipo : e)));
        setElegido(null);
        setDevolucion("");
      })
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const filas: Fila[] = (equipos ?? []).map((e) => ({
    id: e.id,
    nombre: e.nombre,
    estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
    persona: e.persona ?? "",
    devolucion: e.devolucion ?? "",
    accion:
      e.estado === "disponible" ? (
        <Boton
          alPulsar={() => {
            elegir(e);
          }}
        >
          Pedir
        </Boton>
      ) : (
        ""
      ),
  }));

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      <p>{`Has entrado como ${sesion.persona.email}.`}</p>
      {equipos && <Tabla etiqueta="Equipos" columnas={COLUMNAS} filas={filas} vacia="No hay equipos dados de alta." />}
      {elegido && (
        <Formulario etiqueta={`Pedir «${elegido.nombre}»`} alEnviar={pedir}>
          <Campo etiqueta="Fecha de devolución" tipo="date" valor={devolucion} alCambiar={setDevolucion} obligatorio />
          <Boton variante="primario" enviar desactivado={enviando}>
            Confirmar la solicitud
          </Boton>
          <Boton
            alPulsar={() => {
              setElegido(null);
            }}
          >
            Cancelar
          </Boton>
        </Formulario>
      )}
      {reservado && <Aviso tipo="exito">{`«${reservado.nombre}» reservado a tu nombre hasta el ${reservado.devolucion ?? ""}.`}</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
