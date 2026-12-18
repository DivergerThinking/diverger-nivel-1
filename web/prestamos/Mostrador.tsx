import { useCallback, useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Formulario, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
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
 * Mostrador de IT (pantalla «prestamos-mostrador», HU-PRE-02): IT ve los equipos con su estado, persona y devolución
 * (GET /api/equipos), elige un equipo reservado y lo entrega (POST /api/equipos/{id}/entrega), que pasa a prestado con
 * la misma persona y fecha. Enseña también los préstamos vencidos (GET /api/prestamos/vencidos), la lectura que dice que
 * es de IT.
 */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [vencidos, setVencidos] = useState<Vencido[]>([]);
  const [errorVencidos, setErrorVencidos] = useState<string | null>(null);
  const [equipoId, setEquipoId] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [errorEntregar, setErrorEntregar] = useState<string | null>(null);
  const [entregado, setEntregado] = useState<Equipo | null>(null);

  const cargarVencidos = useCallback(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then((lista) => {
        setVencidos(lista);
        setErrorVencidos(null);
      })
      .catch((motivo: unknown) => {
        setErrorVencidos(mensajeDe(motivo));
      });
  }, [sesion]);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      });
    cargarVencidos();
  }, [sesion, cargarVencidos]);

  const entregar = () => {
    setErrorEntregar(null);
    setEntregado(null);
    if (equipoId === null) {
      setErrorEntregar("Elige el equipo reservado que vas a entregar.");
      return;
    }
    setEnviando(true);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(equipoId)}/entrega`, { metodo: "POST" })
      .then((equipo) => {
        setEquipos((anteriores) => anteriores.map((e) => (e.id === equipo.id ? equipo : e)));
        setEntregado(equipo);
        setEquipoId(null);
        cargarVencidos();
      })
      .catch((motivo: unknown) => {
        setErrorEntregar(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const reservados = equipos.filter((e) => e.estado === "reservado").map((e) => ({ id: e.id, texto: `${e.nombre} (${e.persona ?? ""})` }));

  return (
    <section aria-labelledby="prestamos-mostrador">
      <h2 id="prestamos-mostrador">Mostrador de IT</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Tabla
        etiqueta="Equipos"
        operacion="prestamos.listarEquipos"
        columnas={COLUMNAS_EQUIPOS}
        filas={equipos.map((e) => ({
          id: e.id,
          nombre: e.nombre,
          estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
          persona: e.persona ?? "",
          devolucion: e.devolucion ?? "",
        }))}
        vacia="No hay equipos."
      />
      <Formulario etiqueta="Entregar un equipo" operacion="prestamos.entregarEquipo" alEnviar={entregar}>
        <Selector etiqueta="Equipo reservado" nombre="id" opciones={reservados} valor={equipoId} alCambiar={setEquipoId} textoVacio="Elige un equipo reservado" />
        <Boton variante="primario" enviar desactivado={enviando}>
          Entregar
        </Boton>
      </Formulario>
      {errorEntregar && <Aviso tipo="error">{errorEntregar}</Aviso>}
      {entregado && (
        <Aviso tipo="exito">
          Has entregado «{entregado.nombre}»: queda prestado a {entregado.persona} hasta el {entregado.devolucion}.
        </Aviso>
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
