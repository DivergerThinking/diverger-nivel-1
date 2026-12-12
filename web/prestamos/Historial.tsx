import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Formulario, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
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

const COLUMNAS_HISTORIAL = [
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
  { id: "estado", titulo: "Estado" },
];

const COLUMNAS_VENCIDOS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

const mensajeDe = (motivo: unknown): string => (motivo instanceof Error ? motivo.message : String(motivo));

/** Historial de un equipo (spec/contextos/prestamos/pantallas.md, «prestamos-historial»): solo IT. Al abrirse lee
 * GET /api/prestamos/vencidos, que solo responde a IT, y enseña los vencidos o, si la API lo rechaza, su mensaje tal
 * cual. Enseña los equipos de GET /api/equipos para elegir uno y, al pedir su historial, sus préstamos con
 * GET /api/equipos/{id}/historial (HU-SEG-02), del más reciente al más antiguo, en el orden en que los da la API. Si la
 * API falla, como con «No existe el equipo», enseña su mensaje tal cual. */
export function Historial({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [errorDeAcceso, setErrorDeAcceso] = useState<string | null>(null);
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [errorDeEquipos, setErrorDeEquipos] = useState<string | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [historial, setHistorial] = useState<{ nombre: string; entradas: EntradaHistorial[] } | null>(null);
  const [errorDeHistorial, setErrorDeHistorial] = useState<string | null>(null);
  const [consultando, setConsultando] = useState(false);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then((lista) => {
        setVencidos(lista);
      })
      .catch((motivo: unknown) => {
        setErrorDeAcceso(mensajeDe(motivo));
      });
    api<Equipo[]>(sesion, "/api/equipos")
      .then((lista) => {
        setEquipos(lista);
      })
      .catch((motivo: unknown) => {
        setErrorDeEquipos(mensajeDe(motivo));
      });
  }, [sesion]);

  // El equipo elegido o, si aún no se ha elegido ninguno, el primero de la lista.
  const elegido = id ?? equipos?.[0]?.id ?? null;

  const consultar = () => {
    if (!elegido) return;
    const nombre = equipos?.find((e) => e.id === elegido)?.nombre ?? elegido;
    setConsultando(true);
    setErrorDeHistorial(null);
    setHistorial(null);
    api<EntradaHistorial[]>(sesion, `/api/equipos/${encodeURIComponent(elegido)}/historial`)
      .then((entradas) => {
        setHistorial({ nombre, entradas });
      })
      .catch((motivo: unknown) => {
        setErrorDeHistorial(mensajeDe(motivo));
      })
      .finally(() => {
        setConsultando(false);
      });
  };

  return (
    <section aria-labelledby="prestamos-historial">
      <h2 id="prestamos-historial">Historial de un equipo</h2>
      {errorDeAcceso && <Aviso tipo="error">{errorDeAcceso}</Aviso>}
      {errorDeEquipos && <Aviso tipo="error">{errorDeEquipos}</Aviso>}
      {equipos && (
        <Formulario etiqueta="Ver el historial de un equipo" alEnviar={consultar}>
          <Selector
            etiqueta="Equipo"
            nombre="id"
            opciones={equipos.map((e) => ({ id: e.id, texto: e.nombre }))}
            valor={elegido}
            alCambiar={setId}
            textoVacio="No hay equipos dados de alta"
          />
          <Boton variante="primario" enviar desactivado={consultando || !elegido}>
            Ver historial
          </Boton>
        </Formulario>
      )}
      {errorDeHistorial && <Aviso tipo="error">{errorDeHistorial}</Aviso>}
      {historial && (
        <Tabla
          etiqueta={`Historial de ${historial.nombre}`}
          operacion="prestamos.verHistorial"
          columnas={COLUMNAS_HISTORIAL}
          filas={historial.entradas.map((e, posicion) => ({
            id: String(posicion),
            persona: e.persona,
            devolucion: e.devolucion,
            estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "devuelto" ? "exito" : "neutro"} />,
          }))}
          vacia="Este equipo no ha tenido préstamos."
        />
      )}
      {equipos && (
        <Tabla
          etiqueta="Equipos"
          operacion="prestamos.listarEquipos"
          columnas={[{ id: "nombre", titulo: "Equipo" }]}
          filas={equipos.map((e) => ({ id: e.id, nombre: e.nombre }))}
          vacia="No hay equipos dados de alta."
        />
      )}
      {vencidos && (
        <>
          <h3>Préstamos vencidos</h3>
          <Tabla
            etiqueta="Préstamos vencidos"
            operacion="prestamos.listarVencidos"
            columnas={COLUMNAS_VENCIDOS}
            filas={vencidos.map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }))}
            vacia="No hay préstamos vencidos."
          />
        </>
      )}
    </section>
  );
}
