import { useCallback, useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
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

  const cargar = useCallback(() => api<EquipoConEstado[]>(sesion, "/api/equipos"), [sesion]);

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
    </section>
  );
}
