import { useCallback, useEffect, useRef, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Formulario, Selector, Tabla, type Fila } from "../kit/index.js";
import type { Equipo } from "./Equipos.js";
import type { PrestamoVencido } from "./Vencidos.js";

/** Un préstamo del historial como lo da GET /api/equipos/{id}/historial. */
export interface Prestamo {
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

const COLUMNAS_HISTORIAL = [
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
  { id: "estado", titulo: "Estado" },
];

const COLUMNAS_EQUIPOS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

const COLUMNAS_VENCIDOS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Pantalla «prestamos-historial» (spec/contextos/prestamos/pantallas.md), solo para IT: la persona elige un equipo de
 * los de prestamos.listarEquipos y ve sus préstamos, de prestamos.obtenerHistorial, en el orden en que los da la API
 * (del más reciente al más antiguo). Sin préstamos, lo dice. Enseña también los equipos con su estado y los préstamos
 * vencidos, de prestamos.listarVencidos. Si la API falla, enseña su mensaje tal cual.
 */
export function Historial({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vencidos, setVencidos] = useState<PrestamoVencido[] | null>(null);
  const [errorVencidos, setErrorVencidos] = useState<string | null>(null);

  const [equipoId, setEquipoId] = useState<string | null>(null);
  const [historial, setHistorial] = useState<Prestamo[] | null>(null);
  const [errorHistorial, setErrorHistorial] = useState<string | null>(null);
  const [consultando, setConsultando] = useState(false);
  // El equipo de la última consulta: si la persona cambia de equipo antes de que llegue la respuesta, la vieja no se pinta.
  const consultado = useRef<string | null>(null);

  useEffect(() => {
    void api<Equipo[]>(sesion, "/api/equipos")
      .then((lista) => {
        setEquipos(lista);
        setError(null);
      })
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      });
    void api<PrestamoVencido[]>(sesion, "/api/prestamos/vencidos")
      .then((lista) => {
        setVencidos(lista);
        setErrorVencidos(null);
      })
      .catch((motivo: unknown) => {
        setErrorVencidos(mensajeDe(motivo));
      });
  }, [sesion]);

  const consultar = useCallback(
    (id: string | null) => {
      setHistorial(null);
      if (!id) {
        consultado.current = null;
        setConsultando(false);
        setErrorHistorial("Elige el equipo cuyo historial quieres ver.");
        return;
      }
      consultado.current = id;
      setConsultando(true);
      setErrorHistorial(null);
      void api<Prestamo[]>(sesion, `/api/equipos/${encodeURIComponent(id)}/historial`)
        .then((prestamos) => {
          if (consultado.current === id) setHistorial(prestamos);
        })
        .catch((motivo: unknown) => {
          if (consultado.current === id) setErrorHistorial(mensajeDe(motivo));
        })
        .finally(() => {
          if (consultado.current === id) setConsultando(false);
        });
    },
    [sesion],
  );

  const elegir = (id: string) => {
    setEquipoId(id);
    consultar(id);
  };

  const opciones = (equipos ?? []).map((e) => ({ id: e.id, texto: e.nombre }));
  const nombre = (equipos ?? []).find((e) => e.id === equipoId)?.nombre ?? "";
  const filasHistorial: Fila[] = (historial ?? []).map((p, posicion) => ({
    id: String(posicion),
    persona: p.persona,
    devolucion: p.devolucion,
    estado: p.estado,
  }));
  const filasEquipos: Fila[] = (equipos ?? []).map((e) => ({
    id: e.id,
    nombre: e.nombre,
    estado: e.estado,
    persona: e.persona ?? "",
    devolucion: e.devolucion ?? "",
  }));

  return (
    <section aria-labelledby="prestamos-historial">
      <h2 id="prestamos-historial">Historial de un equipo</h2>
      <Formulario etiqueta="Consultar el historial" alEnviar={() => {
          consultar(equipoId);
        }}>
        <Selector etiqueta="Equipo" nombre="id" opciones={opciones} valor={equipoId} alCambiar={elegir} textoVacio="Elige un equipo" />
        <Boton variante="primario" enviar desactivado={consultando}>
          Ver historial
        </Boton>
      </Formulario>
      {historial && (
        <Tabla
          etiqueta={`Historial de ${nombre}`}
          operacion="prestamos.obtenerHistorial"
          columnas={COLUMNAS_HISTORIAL}
          filas={filasHistorial}
          vacia="Este equipo no tiene préstamos."
        />
      )}
      {errorHistorial && <Aviso tipo="error">{errorHistorial}</Aviso>}
      {equipos && (
        <Tabla etiqueta="Equipos" operacion="prestamos.listarEquipos" columnas={COLUMNAS_EQUIPOS} filas={filasEquipos} vacia="No hay equipos dados de alta." />
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {vencidos && (
        <Tabla
          etiqueta="Préstamos vencidos"
          operacion="prestamos.listarVencidos"
          columnas={COLUMNAS_VENCIDOS}
          filas={vencidos.map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }))}
          vacia="No hay préstamos vencidos."
        />
      )}
      {errorVencidos && <Aviso tipo="error">{errorVencidos}</Aviso>}
    </section>
  );
}
