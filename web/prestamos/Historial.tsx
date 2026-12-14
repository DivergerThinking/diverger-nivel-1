import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Formulario, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

interface EntradaHistorial {
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Historial de un equipo (pantalla «prestamos-historial», solo IT): IT elige uno de los equipos de GET /api/equipos y
 * consulta su historial con GET /api/equipos/{id}/historial: sus préstamos, del más reciente al más antiguo, con la
 * persona, la devolución y el estado (HU-EQU-03). Para saber de qué equipos mirar el historial, también enseña los
 * préstamos vencidos de GET /api/prestamos/vencidos. Si la API falla, enseña su mensaje tal cual.
 */
export function Historial({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [consultando, setConsultando] = useState(false);
  const [historial, setHistorial] = useState<{ equipo: Equipo; entradas: EntradaHistorial[] } | null>(null);
  const [errorHistorial, setErrorHistorial] = useState<string | null>(null);
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [errorVencidos, setErrorVencidos] = useState<string | null>(null);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      });
  }, [sesion]);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then(setVencidos)
      .catch((motivo: unknown) => {
        setErrorVencidos(mensajeDe(motivo));
      });
  }, [sesion]);

  const lista = equipos ?? [];
  const id = lista.some((e) => e.id === elegido) ? elegido : (lista[0]?.id ?? null);

  const consultar = () => {
    const equipo = lista.find((e) => e.id === id);
    if (!equipo) return;
    setConsultando(true);
    setErrorHistorial(null);
    setHistorial(null);
    api<EntradaHistorial[]>(sesion, `/api/equipos/${encodeURIComponent(equipo.id)}/historial`)
      .then((entradas) => {
        setHistorial({ equipo, entradas });
      })
      .catch((motivo: unknown) => {
        setErrorHistorial(mensajeDe(motivo));
      })
      .finally(() => {
        setConsultando(false);
      });
  };

  return (
    <section aria-labelledby="prestamos-historial">
      <h2 id="prestamos-historial">Historial de un equipo</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {lista.length > 0 && (
        <Formulario etiqueta="Consultar el historial" alEnviar={consultar}>
          <Selector
            etiqueta="Equipo"
            nombre="id"
            opciones={lista.map((e) => ({ id: e.id, texto: e.nombre }))}
            valor={id}
            alCambiar={setElegido}
          />
          <Boton variante="primario" enviar desactivado={consultando}>
            Consultar historial
          </Boton>
        </Formulario>
      )}
      {equipos && (
        <Tabla
          etiqueta="Equipos"
          operacion="prestamos.listarEquipos"
          columnas={[
            { id: "nombre", titulo: "Equipo" },
            { id: "estado", titulo: "Estado" },
          ]}
          filas={equipos.map((e) => ({
            id: e.id,
            nombre: e.nombre,
            estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
          }))}
          vacia="No hay equipos."
        />
      )}
      {errorHistorial && <Aviso tipo="error">{errorHistorial}</Aviso>}
      {historial && (
        <>
          <h3>Historial del {historial.equipo.nombre}</h3>
          <Tabla
            etiqueta={`Historial del ${historial.equipo.nombre}`}
            operacion="prestamos.listarHistorial"
            columnas={[
              { id: "persona", titulo: "Persona" },
              { id: "devolucion", titulo: "Devolución" },
              { id: "estado", titulo: "Estado" },
            ]}
            filas={historial.entradas.map((entrada, posicion) => ({
              id: String(posicion),
              persona: entrada.persona,
              devolucion: entrada.devolucion,
              estado: <EtiquetaEstado texto={entrada.estado} tono={entrada.estado === "devuelto" ? "exito" : "neutro"} />,
            }))}
            vacia="Este equipo no ha tenido préstamos."
          />
        </>
      )}
      <h3>Préstamos vencidos</h3>
      {vencidos && (
        <Tabla
          etiqueta="Préstamos vencidos"
          operacion="prestamos.listarVencidos"
          columnas={[
            { id: "nombre", titulo: "Equipo" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
          ]}
          filas={vencidos.map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }))}
          vacia="No hay préstamos vencidos."
        />
      )}
      {errorVencidos && <Aviso tipo="error">{errorVencidos}</Aviso>}
    </section>
  );
}
