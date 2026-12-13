import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Formulario, Selector, Tabla } from "../kit/index.js";

/** Un equipo con su estado, como lo devuelve GET /api/equipos (Equipo del contrato de préstamos). */
interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

/** Un préstamo vencido, como lo devuelve GET /api/prestamos/vencidos (Vencido del contrato de préstamos). */
interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

/** Un préstamo del historial, como lo devuelve GET /api/equipos/{id}/historial (EntradaHistorial del contrato). */
interface EntradaHistorial {
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

function mensajeDe(motivo: unknown): string {
  return motivo instanceof Error ? motivo.message : String(motivo);
}

/**
 * Historial del equipo (spec/contextos/prestamos/pantallas.md, prestamos-historial), solo para IT: la lista de
 * GET /api/equipos y los préstamos vencidos de GET /api/prestamos/vencidos. IT elige un equipo y consulta su historial con
 * GET /api/equipos/{id}/historial: sus préstamos en el orden de la API (del más reciente al más antiguo), con la persona,
 * la devolución y el estado (HU-SEG-02). Si la API falla, enseña su mensaje tal cual.
 */
export function Historial({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [errorVencidos, setErrorVencidos] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [consultando, setConsultando] = useState(false);
  const [errorHistorial, setErrorHistorial] = useState<string | null>(null);
  const [historial, setHistorial] = useState<{ nombre: string; entradas: EntradaHistorial[] } | null>(null);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      });
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then(setVencidos)
      .catch((motivo: unknown) => {
        setErrorVencidos(mensajeDe(motivo));
      });
  }, [sesion]);

  const lista = equipos ?? [];
  // Sin elegir nada, o si el elegido ya no está en la lista, va el primero.
  const id = lista.some((equipo) => equipo.id === elegido) ? elegido : (lista[0]?.id ?? null);

  function consultar() {
    if (!id) return;
    const nombre = lista.find((equipo) => equipo.id === id)?.nombre ?? id;
    setConsultando(true);
    setErrorHistorial(null);
    setHistorial(null);
    void api<EntradaHistorial[]>(sesion, `/api/equipos/${encodeURIComponent(id)}/historial`)
      .then((entradas) => {
        setHistorial({ nombre, entradas });
      })
      .catch((motivo: unknown) => {
        setErrorHistorial(mensajeDe(motivo));
      })
      .finally(() => {
        setConsultando(false);
      });
  }

  return (
    <section aria-labelledby="prestamos-historial-titulo">
      <h2 id="prestamos-historial-titulo">Historial del equipo</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos"
          operacion="prestamos.listarEquipos"
          columnas={[
            { id: "nombre", titulo: "Nombre" },
            { id: "estado", titulo: "Estado" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
          ]}
          filas={equipos.map((equipo) => ({
            id: equipo.id,
            nombre: equipo.nombre,
            estado: <EtiquetaEstado texto={equipo.estado} tono={equipo.estado === "disponible" ? "exito" : "neutro"} />,
            persona: equipo.persona ?? "",
            devolucion: equipo.devolucion ?? "",
          }))}
          vacia="Todavía no hay equipos."
        />
      )}
      {equipos && equipos.length > 0 && (
        <>
          <h3>Consultar el historial de un equipo</h3>
          <Formulario etiqueta="Consultar el historial" operacion="prestamos.obtenerHistorial" alEnviar={consultar}>
            <Selector
              etiqueta="Equipo"
              nombre="id"
              opciones={equipos.map((equipo) => ({ id: equipo.id, texto: equipo.nombre }))}
              valor={id}
              alCambiar={setElegido}
            />
            <Boton variante="primario" enviar desactivado={consultando}>
              Consultar el historial
            </Boton>
          </Formulario>
        </>
      )}
      {errorHistorial && <Aviso tipo="error">{errorHistorial}</Aviso>}
      {historial && (
        <Tabla
          etiqueta={`Historial de ${historial.nombre}`}
          operacion="prestamos.obtenerHistorial"
          columnas={[
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
            { id: "estado", titulo: "Estado" },
          ]}
          filas={historial.entradas.map((entrada, posicion) => ({
            id: String(posicion),
            persona: entrada.persona,
            devolucion: entrada.devolucion,
            estado: <EtiquetaEstado texto={entrada.estado} />,
          }))}
          vacia="Este equipo todavía no ha tenido préstamos."
        />
      )}
      <h3>Préstamos vencidos</h3>
      {errorVencidos && <Aviso tipo="error">{errorVencidos}</Aviso>}
      {vencidos && (
        <Tabla
          etiqueta="Préstamos vencidos"
          operacion="prestamos.listarVencidos"
          columnas={[
            { id: "nombre", titulo: "Equipo" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
          ]}
          filas={vencidos.map((vencido) => ({ id: vencido.id, nombre: vencido.nombre, persona: vencido.persona, devolucion: vencido.devolucion }))}
          vacia="No hay préstamos vencidos."
        />
      )}
    </section>
  );
}
