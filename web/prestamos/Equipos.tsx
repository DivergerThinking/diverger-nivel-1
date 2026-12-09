import { useCallback, useEffect, useState } from "react";
import { api, siPuedeLlamar, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, Tabla } from "../kit/index.js";

interface EquipoConEstado {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

const mensajeDe = (motivo: unknown): string => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Enseña los equipos con su estado (GET /api/equipos) y deja pedir uno disponible con su fecha de devolución
 * (POST /api/equipos/{id}/solicitud); si la API falla, enseña su mensaje tal cual.
 */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<EquipoConEstado[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<EquipoConEstado | null>(null);
  const [devolucion, setDevolucion] = useState("");
  const [errorDeSolicitud, setErrorDeSolicitud] = useState<string | null>(null);
  const [pedido, setPedido] = useState<EquipoConEstado | null>(null);

  const [esDeIT, setEsDeIT] = useState(false);
  const [entregado, setEntregado] = useState<EquipoConEstado | null>(null);
  const [errorDeEntrega, setErrorDeEntrega] = useState<string | null>(null);

  const [devuelto, setDevuelto] = useState<EquipoConEstado | null>(null);
  const [errorDeDevolucion, setErrorDeDevolucion] = useState<string | null>(null);

  const cargar = useCallback(() => api<EquipoConEstado[]>(sesion, "/api/equipos"), [sesion]);

  // Las acciones de IT solo aparecen si la API deja a la persona ver los préstamos vencidos.
  useEffect(() => {
    let vigente = true;
    void siPuedeLlamar("/api/prestamos/vencidos")(sesion).then((puede) => {
      if (vigente) setEsDeIT(puede);
    });
    return () => {
      vigente = false;
    };
  }, [sesion]);

  useEffect(() => {
    let vigente = true;
    cargar()
      .then((lista) => {
        if (vigente) setEquipos(lista);
      })
      .catch((motivo: unknown) => {
        if (vigente) setError(mensajeDe(motivo));
      });
    return () => {
      vigente = false;
    };
  }, [cargar]);

  const elegir = (equipo: EquipoConEstado) => {
    setElegido(equipo);
    setDevolucion("");
    setErrorDeSolicitud(null);
    setPedido(null);
  };

  const pedir = () => {
    if (!elegido) return;
    setErrorDeSolicitud(null);
    setPedido(null);
    api<EquipoConEstado>(sesion, `/api/equipos/${encodeURIComponent(elegido.id)}/solicitud`, {
      metodo: "POST",
      cuerpo: devolucion === "" ? {} : { devolucion },
    })
      .then((reservado) => {
        setPedido(reservado);
        setElegido(null);
        setDevolucion("");
        return cargar().then(setEquipos);
      })
      .catch((motivo: unknown) => {
        setErrorDeSolicitud(mensajeDe(motivo));
      });
  };

  const entregar = (equipo: EquipoConEstado) => {
    setErrorDeEntrega(null);
    setEntregado(null);
    api<EquipoConEstado>(sesion, `/api/equipos/${encodeURIComponent(equipo.id)}/entrega`, { metodo: "POST" })
      .then((prestado) => {
        setEntregado(prestado);
        return cargar().then(setEquipos);
      })
      .catch((motivo: unknown) => {
        setErrorDeEntrega(mensajeDe(motivo));
      });
  };

  const devolver = (equipo: EquipoConEstado) => {
    setErrorDeDevolucion(null);
    setDevuelto(null);
    api<EquipoConEstado>(sesion, `/api/equipos/${encodeURIComponent(equipo.id)}/devolucion`, { metodo: "POST" })
      .then((libre) => {
        setDevuelto(libre);
        return cargar().then(setEquipos);
      })
      .catch((motivo: unknown) => {
        setErrorDeDevolucion(mensajeDe(motivo));
      });
  };

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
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
            accion:
              e.estado === "disponible" ? (
                <Boton
                  alPulsar={() => {
                    elegir(e);
                  }}
                >{`Pedir ${e.nombre}`}</Boton>
              ) : e.estado === "reservado" && esDeIT ? (
                <Boton
                  alPulsar={() => {
                    entregar(e);
                  }}
                >{`Entregar ${e.nombre}`}</Boton>
              ) : e.estado === "prestado" && esDeIT ? (
                <Boton
                  alPulsar={() => {
                    devolver(e);
                  }}
                >{`Devolver ${e.nombre}`}</Boton>
              ) : (
                ""
              ),
          }))}
          vacia="Todavía no hay equipos."
        />
      )}
      {elegido && (
        <Formulario etiqueta={`Pedir ${elegido.nombre}`} alEnviar={pedir}>
          <Campo etiqueta="Fecha de devolución" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
          <Boton variante="primario" enviar>
            Pedir
          </Boton>
        </Formulario>
      )}
      {pedido && (
        <Aviso tipo="exito">{`${pedido.nombre} reservado hasta el ${pedido.devolucion ?? ""}.`}</Aviso>
      )}
      {errorDeSolicitud && <Aviso tipo="error">{errorDeSolicitud}</Aviso>}
      {entregado && (
        <Aviso tipo="exito">{`${entregado.nombre} entregado a ${entregado.persona ?? ""} hasta el ${entregado.devolucion ?? ""}.`}</Aviso>
      )}
      {errorDeEntrega && <Aviso tipo="error">{errorDeEntrega}</Aviso>}
      {devuelto && <Aviso tipo="exito">{`${devuelto.nombre} devuelto: ya está disponible.`}</Aviso>}
      {errorDeDevolucion && <Aviso tipo="error">{errorDeDevolucion}</Aviso>}
    </section>
  );
}
