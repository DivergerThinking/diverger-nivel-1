import { useCallback, useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, Formulario, Tabla } from "../kit/index.js";

interface EquipoConEstado {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

const mensajeDe = (motivo: unknown): string => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Enseña los equipos disponibles (GET /api/equipos) y deja a IT prestar uno a quien viene al mostrador con su correo y
 * su fecha de devolución (POST /api/equipos/{id}/prestamo); si la API falla, enseña su mensaje tal cual.
 */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<EquipoConEstado[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<EquipoConEstado | null>(null);
  const [persona, setPersona] = useState("");
  const [devolucion, setDevolucion] = useState("");
  const [errorDePrestamo, setErrorDePrestamo] = useState<string | null>(null);
  const [prestado, setPrestado] = useState<EquipoConEstado | null>(null);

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
    setPersona("");
    setDevolucion("");
    setErrorDePrestamo(null);
    setPrestado(null);
  };

  const prestar = () => {
    if (!elegido) return;
    setErrorDePrestamo(null);
    setPrestado(null);
    api<EquipoConEstado>(sesion, `/api/equipos/${encodeURIComponent(elegido.id)}/prestamo`, {
      metodo: "POST",
      cuerpo: {
        ...(persona === "" ? {} : { persona }),
        ...(devolucion === "" ? {} : { devolucion }),
      },
    })
      .then((resultado) => {
        setPrestado(resultado);
        setElegido(null);
        setPersona("");
        setDevolucion("");
        return cargar().then(setEquipos);
      })
      .catch((motivo: unknown) => {
        setErrorDePrestamo(mensajeDe(motivo));
      });
  };

  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible");

  return (
    <section aria-labelledby="prestamos-mostrador">
      <h2 id="prestamos-mostrador">Préstamo en el mostrador</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos disponibles"
          columnas={[
            { id: "nombre", titulo: "Equipo" },
            { id: "accion", titulo: "Acción" },
          ]}
          filas={disponibles.map((e) => ({
            id: e.id,
            nombre: e.nombre,
            accion: (
              <Boton
                alPulsar={() => {
                  elegir(e);
                }}
              >{`Prestar ${e.nombre}`}</Boton>
            ),
          }))}
          vacia="No hay equipos disponibles."
        />
      )}
      {elegido && (
        <Formulario etiqueta={`Prestar ${elegido.nombre}`} alEnviar={prestar}>
          <Campo etiqueta="Correo de la persona" tipo="email" valor={persona} alCambiar={setPersona} />
          <Campo etiqueta="Fecha de devolución" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
          <Boton variante="primario" enviar>
            Prestar
          </Boton>
        </Formulario>
      )}
      {prestado && (
        <Aviso tipo="exito">{`${prestado.nombre} prestado a ${prestado.persona ?? ""} hasta el ${prestado.devolucion ?? ""}.`}</Aviso>
      )}
      {errorDePrestamo && <Aviso tipo="error">{errorDePrestamo}</Aviso>}
    </section>
  );
}
