import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Formulario, ListaVacia, Selector, Tabla } from "../kit/index.js";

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
];

/**
 * Gestión de préstamos (HU-ACC-02, HU-IT-02): solo para IT, que ve los equipos con GET /api/equipos y entrega uno
 * reservado con POST /api/equipos/{id}/entrega. Quién la ve lo decide GET /api/prestamos/vencidos en index.tsx; la API
 * sigue respondiendo 403 a quien no es de IT.
 */
export function Gestion({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [entregado, setEntregado] = useState<Equipo | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vigente = true;
    api<Equipo[]>(sesion, "/api/equipos")
      .then((lista) => {
        if (vigente) setEquipos(lista);
      })
      .catch((motivo: unknown) => {
        if (vigente) setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
    return () => {
      vigente = false;
    };
  }, [sesion]);

  const reservados = (equipos ?? []).filter((e) => e.estado === "reservado");
  // El equipo que se entrega: el elegido si sigue reservado; si no, el primero reservado.
  const equipoEntregado = reservados.find((e) => e.id === elegido) ?? reservados[0];

  const entregar = () => {
    if (!equipoEntregado) return;
    setEnviando(true);
    setError(null);
    setEntregado(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(equipoEntregado.id)}/entrega`, { metodo: "POST" })
      .then((equipo) => {
        setEntregado(equipo);
        setEquipos((lista) => (lista ?? []).map((e) => (e.id === equipo.id ? equipo : e)));
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const filas = (equipos ?? []).map((e) => ({
    id: e.id,
    nombre: e.nombre,
    estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
    persona: e.persona ?? "",
    devolucion: e.devolucion ?? "",
  }));

  return (
    <section aria-labelledby="prestamos-gestion">
      <h2 id="prestamos-gestion">Gestión de préstamos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {entregado && (
        <Aviso tipo="exito">
          Equipo «{entregado.nombre}» entregado a {entregado.persona} con devolución {entregado.devolucion}.
        </Aviso>
      )}
      {equipos && <Tabla etiqueta="Gestión de préstamos" columnas={COLUMNAS} filas={filas} vacia="No hay equipos dados de alta." />}
      {equipos &&
        (equipoEntregado ? (
          <Formulario etiqueta="Entregar un equipo reservado" alEnviar={entregar}>
            <Selector
              etiqueta="Equipo reservado"
              opciones={reservados.map((e) => ({ id: e.id, texto: `${e.nombre} · ${e.persona ?? ""}` }))}
              valor={equipoEntregado.id}
              alCambiar={setElegido}
            />
            <Boton variante="primario" enviar desactivado={enviando}>Entregar</Boton>
          </Formulario>
        ) : (
          <ListaVacia mensaje="No hay equipos reservados para entregar." />
        ))}
    </section>
  );
}
