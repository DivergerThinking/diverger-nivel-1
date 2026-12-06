import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/** Equipos (spec/contextos/prestamos/pantallas.md, HU-ACC-01, HU-INV-02, HU-PRE-01 y HU-PRE-05): con la sesión de Google, pide
 * GET /api/equipos y enseña cada equipo con su estado y, si lo tiene, la persona y la fecha de devolución. En un equipo
 * disponible la persona indica la fecha de devolución y lo pide con POST /api/equipos/{id}/solicitud. Si la API falla,
 * enseña su mensaje tal cual. */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<Equipo | null>(null);
  const [devolucion, setDevolucion] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [reservado, setReservado] = useState<Equipo | null>(null);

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

  function elegir(equipo: Equipo) {
    setElegido(equipo);
    setDevolucion("");
    setError(null);
    setReservado(null);
  }

  function pedir() {
    if (!elegido) return;
    setEnviando(true);
    setError(null);
    void api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(elegido.id)}/solicitud`, { metodo: "POST", cuerpo: { devolucion } })
      .then((equipo) => {
        setEquipos((lista) => lista?.map((e) => (e.id === equipo.id ? equipo : e)) ?? null);
        setReservado(equipo);
        setElegido(null);
      })
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  }

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {reservado && (
        <Aviso tipo="exito">
          Equipo «{reservado.nombre}» reservado a tu nombre hasta el {reservado.devolucion}. Recógelo en IT.
        </Aviso>
      )}
      {equipos && (
        <Tabla
          etiqueta="Equipos"
          columnas={[
            { id: "nombre", titulo: "Equipo" },
            { id: "estado", titulo: "Estado" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
            { id: "accion", titulo: "Acción" },
          ]}
          filas={equipos.map((e) => ({
            id: e.id,
            nombre: e.nombre,
            estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
            persona: e.persona ?? "",
            devolucion: e.devolucion ?? "",
            accion: e.estado === "disponible" ? <Boton
                  alPulsar={() => {
                    elegir(e);
                  }}
                >
                  Pedir
                </Boton> : "",
          }))}
          vacia="Todavía no hay equipos."
        />
      )}
      {elegido && (
        <Formulario etiqueta={`Pedir «${elegido.nombre}»`} alEnviar={pedir}>
          <Campo etiqueta="Fecha de devolución" tipo="date" valor={devolucion} alCambiar={setDevolucion} obligatorio />
          <Boton variante="primario" enviar desactivado={enviando}>
            Pedir el equipo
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
    </section>
  );
}
