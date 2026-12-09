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
 * IT ve los equipos con su estado, persona y fecha de devolución (GET /api/equipos) y, en cada uno, la acción que
 * corresponde a su estado: un equipo reservado lo entrega (POST /api/equipos/{id}/entrega) y pasa a prestado con la
 * misma persona y fecha; uno disponible lo presta en el mostrador a una persona con su fecha de devolución
 * (POST /api/equipos/{id}/prestamo), y de uno prestado apunta la devolución (POST /api/equipos/{id}/devolucion) y
 * vuelve a estar disponible, sin persona ni fecha. Si la API falla, su mensaje.
 */
export function GestionPrestamos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [aPrestar, setAPrestar] = useState<Equipo | null>(null);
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

  const actualizar = (equipo: Equipo) => {
    setEquipos((lista) => (lista ?? []).map((e) => (e.id === equipo.id ? equipo : e)));
  };

  const entregar = (elegido: Equipo) => {
    setEnviando(true);
    setError(null);
    setHecho(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(elegido.id)}/entrega`, { metodo: "POST" })
      .then((equipo) => {
        actualizar(equipo);
        setHecho(`«${equipo.nombre}» entregado a ${equipo.persona ?? ""} hasta el ${equipo.devolucion ?? ""}.`);
      })
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const devolver = (elegido: Equipo) => {
    setEnviando(true);
    setError(null);
    setHecho(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(elegido.id)}/devolucion`, { metodo: "POST" })
      .then((equipo) => {
        actualizar(equipo);
        setHecho(`«${equipo.nombre}» devuelto: ya está disponible.`);
      })
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const elegirParaPrestar = (equipo: Equipo) => {
    setAPrestar(equipo);
    setPersona("");
    setDevolucion("");
    setError(null);
    setHecho(null);
  };

  const prestar = () => {
    if (!aPrestar) return;
    setEnviando(true);
    setError(null);
    setHecho(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(aPrestar.id)}/prestamo`, { metodo: "POST", cuerpo: { persona, devolucion } })
      .then((equipo) => {
        actualizar(equipo);
        setAPrestar(null);
        setHecho(`«${equipo.nombre}» prestado a ${equipo.persona ?? ""} hasta el ${equipo.devolucion ?? ""}.`);
      })
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const accion = (e: Equipo) => {
    if (e.estado === "disponible") {
      return (
        <Boton
          alPulsar={() => {
            elegirParaPrestar(e);
          }}
        >
          Prestar
        </Boton>
      );
    }
    if (e.estado === "reservado") {
      return (
        <Boton
          variante="primario"
          desactivado={enviando}
          alPulsar={() => {
            entregar(e);
          }}
        >
          Entregar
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
  };

  const filas: Fila[] = (equipos ?? []).map((e) => ({
    id: e.id,
    nombre: e.nombre,
    estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
    persona: e.persona ?? "",
    devolucion: e.devolucion ?? "",
    accion: accion(e),
  }));

  return (
    <section aria-labelledby="prestamos-gestion">
      <h2 id="prestamos-gestion">Gestión de préstamos</h2>
      {equipos && <Tabla etiqueta="Gestión de préstamos" columnas={COLUMNAS} filas={filas} vacia="No hay equipos dados de alta." />}
      {aPrestar && (
        <Formulario etiqueta={`Prestar «${aPrestar.nombre}»`} alEnviar={prestar}>
          <Campo etiqueta="Persona" tipo="email" valor={persona} alCambiar={setPersona} obligatorio />
          <Campo etiqueta="Fecha de devolución" tipo="date" valor={devolucion} alCambiar={setDevolucion} obligatorio />
          <Boton variante="primario" enviar desactivado={enviando}>
            Confirmar el préstamo
          </Boton>
          <Boton
            alPulsar={() => {
              setAPrestar(null);
            }}
          >
            Cancelar
          </Boton>
        </Formulario>
      )}
      {hecho && <Aviso tipo="exito">{hecho}</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
