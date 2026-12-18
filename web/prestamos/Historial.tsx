import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Formulario, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
}

interface EntradaDeHistorial {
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

const COLUMNAS_EQUIPOS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
];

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

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Historial de un equipo (pantalla «prestamos-historial», HU-CON-02): IT elige un equipo de la lista (GET /api/equipos)
 * y consulta sus préstamos del más reciente al más antiguo, con la persona, la devolución y el estado
 * (GET /api/equipos/{id}/historial). Enseña también los préstamos vencidos (GET /api/prestamos/vencidos), la lectura
 * que dice que es de IT.
 */
export function Historial({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [vencidos, setVencidos] = useState<Vencido[]>([]);
  const [errorVencidos, setErrorVencidos] = useState<string | null>(null);
  const [equipoId, setEquipoId] = useState<string | null>(null);
  const [consultando, setConsultando] = useState(false);
  const [errorHistorial, setErrorHistorial] = useState<string | null>(null);
  const [historial, setHistorial] = useState<{ equipo: string; entradas: EntradaDeHistorial[] } | null>(null);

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

  const consultar = () => {
    setErrorHistorial(null);
    setHistorial(null);
    if (equipoId === null) {
      setErrorHistorial("Elige el equipo cuyo historial quieres ver.");
      return;
    }
    const nombre = equipos.find((e) => e.id === equipoId)?.nombre ?? equipoId;
    setConsultando(true);
    api<EntradaDeHistorial[]>(sesion, `/api/equipos/${encodeURIComponent(equipoId)}/historial`)
      .then((entradas) => {
        setHistorial({ equipo: nombre, entradas });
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
      <Tabla
        etiqueta="Equipos"
        operacion="prestamos.listarEquipos"
        columnas={COLUMNAS_EQUIPOS}
        filas={equipos.map((e) => ({ id: e.id, nombre: e.nombre, estado: e.estado }))}
        vacia="No hay equipos."
      />
      <Formulario etiqueta="Consultar el historial" alEnviar={consultar}>
        <Selector
          etiqueta="Equipo"
          nombre="id"
          opciones={equipos.map((e) => ({ id: e.id, texto: e.nombre }))}
          valor={equipoId}
          alCambiar={setEquipoId}
          textoVacio="Elige un equipo"
        />
        <Boton variante="primario" enviar desactivado={consultando}>
          Ver el historial
        </Boton>
      </Formulario>
      {errorHistorial && <Aviso tipo="error">{errorHistorial}</Aviso>}
      {historial && (
        <Tabla
          etiqueta={`Historial de «${historial.equipo}»`}
          operacion="prestamos.obtenerHistorial"
          columnas={COLUMNAS_HISTORIAL}
          filas={historial.entradas.map((e, i) => ({
            id: String(i),
            persona: e.persona,
            devolucion: e.devolucion,
            estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "devuelto" ? "exito" : "neutro"} />,
          }))}
          vacia={`«${historial.equipo}» no se ha prestado nunca.`}
        />
      )}
      {errorVencidos && <Aviso tipo="error">{errorVencidos}</Aviso>}
      <Tabla
        etiqueta="Préstamos vencidos"
        operacion="prestamos.listarVencidos"
        columnas={COLUMNAS_VENCIDOS}
        filas={vencidos.map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }))}
        vacia="No hay préstamos vencidos."
      />
    </section>
  );
}
