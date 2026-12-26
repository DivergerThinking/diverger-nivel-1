import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Formulario, Selector, Tabla } from "../kit/index.js";

interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

interface Equipo {
  id: string;
  nombre: string;
}

interface EntradaHistorial {
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

/**
 * Historial de un equipo (spec/contextos/prestamos/pantallas.md, «prestamos-historial»), solo para IT: al abrirla lee los
 * préstamos vencidos con GET /api/prestamos/vencidos, que responde 403 «Solo IT puede hacer esto.» a quien no es de IT,
 * y los equipos con GET /api/equipos para elegir uno. Del equipo elegido lee GET /api/equipos/{id}/historial y enseña sus
 * préstamos en el orden en que llegan, del más reciente al más antiguo, con la persona, la devolución y el estado. Si la
 * API falla, enseña su mensaje tal cual («No existe el equipo»).
 */
export function Historial({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [consulta, setConsulta] = useState(0);
  // La respuesta del historial, con la consulta a la que responde: solo se enseña la de la consulta en curso.
  const [respuesta, setRespuesta] = useState<{ clave: string; entradas?: EntradaHistorial[]; error?: string } | null>(null);

  useEffect(() => {
    const fallo = (motivo: unknown) => {
      setError(motivo instanceof Error ? motivo.message : String(motivo));
    };
    api<Vencido[]>(sesion, "/api/prestamos/vencidos").then(setVencidos).catch(fallo);
    api<Equipo[]>(sesion, "/api/equipos").then(setEquipos).catch(fallo);
  }, [sesion]);

  // Sin elegir, o si el elegido ya no está en la lista, se consulta el primero.
  const id = (equipos ?? []).some((e) => e.id === elegido) ? elegido : (equipos?.[0]?.id ?? null);

  const clave = id ? `${id}#${consulta}` : null;

  useEffect(() => {
    if (!id || !clave) return;
    let vigente = true;
    api<EntradaHistorial[]>(sesion, `/api/equipos/${encodeURIComponent(id)}/historial`)
      .then((entradas) => {
        if (vigente) setRespuesta({ clave, entradas });
      })
      .catch((motivo: unknown) => {
        if (vigente) setRespuesta({ clave, error: motivo instanceof Error ? motivo.message : String(motivo) });
      });
    return () => {
      vigente = false;
    };
  }, [sesion, id, clave]);

  const historial = respuesta?.clave === clave ? (respuesta.entradas ?? null) : null;
  const errorHistorial = respuesta?.clave === clave ? (respuesta.error ?? null) : null;

  return (
    <section aria-labelledby="prestamos-historial">
      <h2 id="prestamos-historial">Historial de un equipo</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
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
      {equipos && (
        <>
          <Tabla
            etiqueta="Equipos"
            operacion="prestamos.listarEquipos"
            columnas={[{ id: "nombre", titulo: "Equipo" }]}
            filas={equipos.map((e) => ({ id: e.id, nombre: e.nombre }))}
            vacia="Todavía no hay equipos."
          />
          <Formulario
            etiqueta="Ver el historial de un equipo"
            alEnviar={() => {
              setConsulta((n) => n + 1);
            }}
          >
            <Selector
              etiqueta="Equipo"
              nombre="id"
              opciones={equipos.map((e) => ({ id: e.id, texto: e.nombre }))}
              valor={id}
              alCambiar={setElegido}
              textoVacio="No hay equipos"
            />
            <Boton variante="primario" enviar desactivado={!id}>
              Ver historial
            </Boton>
          </Formulario>
        </>
      )}
      {errorHistorial && <Aviso tipo="error">{errorHistorial}</Aviso>}
      {historial && (
        <Tabla
          etiqueta="Historial del equipo"
          operacion="prestamos.obtenerHistorial"
          columnas={[
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
            { id: "estado", titulo: "Estado" },
          ]}
          filas={historial.map((h, i) => ({ id: String(i), persona: h.persona, devolucion: h.devolucion, estado: h.estado }))}
          vacia="Este equipo no ha tenido préstamos."
        />
      )}
    </section>
  );
}
