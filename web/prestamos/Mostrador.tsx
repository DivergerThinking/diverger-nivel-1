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

/** Mostrador de IT (spec/contextos/prestamos/pantallas.md, HU-PRE-02, HU-PRE-03 y HU-PRE-04): con la sesión de Google,
 * pide GET /api/equipos y enseña cada equipo con su estado, persona y fecha de devolución. En un equipo reservado, IT lo
 * entrega con POST /api/equipos/{id}/entrega; en uno disponible, lo presta indicando la persona y la fecha de devolución
 * con POST /api/equipos/{id}/prestamo; en uno prestado, apunta su devolución con POST /api/equipos/{id}/devolucion. Si
 * la API falla, enseña su mensaje tal cual. */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [hecho, setHecho] = useState<string | null>(null);
  const [elegido, setElegido] = useState<Equipo | null>(null);
  const [persona, setPersona] = useState("");
  const [devolucion, setDevolucion] = useState("");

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

  /** Llama a la operación y, si sale bien, cambia el equipo en la lista y enseña el aviso que le toca. */
  function enviar(ruta: string, cuerpo: unknown, aviso: (equipo: Equipo) => string) {
    setEnviando(true);
    setError(null);
    setHecho(null);
    void api<Equipo>(sesion, ruta, { metodo: "POST", ...(cuerpo !== undefined ? { cuerpo } : {}) })
      .then((equipo) => {
        setEquipos((lista) => lista?.map((e) => (e.id === equipo.id ? equipo : e)) ?? null);
        setHecho(aviso(equipo));
        setElegido(null);
      })
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  }

  function entregar(equipo: Equipo) {
    enviar(`/api/equipos/${encodeURIComponent(equipo.id)}/entrega`, undefined, (e) =>
      `Equipo «${e.nombre}» entregado a ${e.persona ?? ""} hasta el ${e.devolucion ?? ""}.`,
    );
  }

  function devolver(equipo: Equipo) {
    enviar(`/api/equipos/${encodeURIComponent(equipo.id)}/devolucion`, undefined, (e) => `Equipo «${e.nombre}» devuelto: ya está disponible.`);
  }

  function elegir(equipo: Equipo) {
    setElegido(equipo);
    setPersona("");
    setDevolucion("");
    setError(null);
    setHecho(null);
  }

  function prestar() {
    if (!elegido) return;
    enviar(`/api/equipos/${encodeURIComponent(elegido.id)}/prestamo`, { persona, devolucion }, (e) =>
      `Equipo «${e.nombre}» prestado a ${e.persona ?? ""} hasta el ${e.devolucion ?? ""}.`,
    );
  }

  function accion(e: Equipo) {
    if (e.estado === "reservado") {
      return (
        <Boton
          desactivado={enviando}
          alPulsar={() => {
            entregar(e);
          }}
        >
          Entregar
        </Boton>
      );
    }
    if (e.estado === "disponible") {
      return (
        <Boton
          desactivado={enviando}
          alPulsar={() => {
            elegir(e);
          }}
        >
          Prestar
        </Boton>
      );
    }
    return (
      <Boton
        desactivado={enviando}
        alPulsar={() => {
          devolver(e);
        }}
      >
        Apuntar la devolución
      </Boton>
    );
  }

  return (
    <section aria-labelledby="prestamos-mostrador">
      <h2 id="prestamos-mostrador">Mostrador de IT</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {hecho && <Aviso tipo="exito">{hecho}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos del mostrador"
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
            accion: accion(e),
          }))}
          vacia="Todavía no hay equipos."
        />
      )}
      {elegido && (
        <Formulario etiqueta={`Prestar «${elegido.nombre}»`} alEnviar={prestar}>
          <Campo etiqueta="Persona" tipo="email" valor={persona} alCambiar={setPersona} />
          <Campo etiqueta="Fecha de devolución" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
          <Boton variante="primario" enviar desactivado={enviando}>
            Prestar el equipo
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
