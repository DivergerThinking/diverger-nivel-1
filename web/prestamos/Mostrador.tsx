import { useCallback, useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Tabla } from "../kit/index.js";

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

/** El mostrador de IT: entrega, presta y apunta la devolución de los equipos; si la API falla, enseña su mensaje tal cual. */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [persona, setPersona] = useState("");
  const [devolucion, setDevolucion] = useState("");

  const mostrarError = (motivo: unknown) => {
    setError(motivo instanceof Error ? motivo.message : String(motivo));
  };

  const recargar = useCallback(() => api<Equipo[]>(sesion, "/api/equipos").then(setEquipos), [sesion]);

  useEffect(() => {
    let vigente = true;
    api<Equipo[]>(sesion, "/api/equipos")
      .then((lista) => {
        if (vigente) setEquipos(lista);
      })
      .catch((motivo: unknown) => {
        if (vigente) mostrarError(motivo);
      });
    return () => {
      vigente = false;
    };
  }, [sesion]);

  const hacer = (ruta: string, cuerpo?: unknown) => {
    setError(null);
    api(sesion, ruta, { metodo: "POST", ...(cuerpo !== undefined ? { cuerpo } : {}) })
      .then(recargar)
      .catch(mostrarError);
  };

  const accion = (equipo: Equipo) => {
    if (equipo.estado === "reservado") {
      return <Boton alPulsar={() => { hacer(`/api/equipos/${equipo.id}/entrega`); }}>Entregar</Boton>;
    }
    if (equipo.estado === "disponible") {
      return <Boton alPulsar={() => { hacer(`/api/equipos/${equipo.id}/prestamo`, { persona, devolucion }); }}>Prestar</Boton>;
    }
    return <Boton alPulsar={() => { hacer(`/api/equipos/${equipo.id}/devolucion`); }}>Apuntar devolución</Boton>;
  };

  return (
    <section aria-labelledby="prestamos-mostrador">
      <h2 id="prestamos-mostrador">Mostrador de IT</h2>
      <Campo etiqueta="Persona del préstamo" tipo="email" valor={persona} alCambiar={setPersona} />
      <Campo etiqueta="Fecha de devolución del préstamo" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos"
          columnas={COLUMNAS}
          filas={equipos.map((equipo) => ({
            id: equipo.id,
            nombre: equipo.nombre,
            estado: <EtiquetaEstado texto={equipo.estado} tono={equipo.estado === "disponible" ? "exito" : "neutro"} />,
            persona: equipo.persona ?? "",
            devolucion: equipo.devolucion ?? "",
            accion: accion(equipo),
          }))}
          vacia="Todavía no hay equipos."
        />
      )}
    </section>
  );
}
