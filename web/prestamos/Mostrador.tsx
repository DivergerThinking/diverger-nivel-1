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

interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

const COLUMNAS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

/**
 * Mostrador de IT (pantalla prestamos-mostrador): solo IT. Primero GET /api/prestamos/vencidos, que responde 403 a quien
 * no es de IT (HU-ACC-02); después los equipos de GET /api/equipos con su estado, marcando los prestados vencidos.
 * IT entrega un equipo reservado con POST /api/equipos/{id}/entrega (HU-PRE-02).
 */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [vencidos, setVencidos] = useState<Set<string>>(new Set());
  const [elegido, setElegido] = useState<string | null>(null);
  const [entregado, setEntregado] = useState<Equipo | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then(async (lista) => {
        const todos = await api<Equipo[]>(sesion, "/api/equipos");
        setVencidos(new Set(lista.map((vencido) => vencido.id)));
        setEquipos(todos);
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  const reservados = (equipos ?? []).filter((equipo) => equipo.estado === "reservado");
  // Sin elegir, el primero reservado: así siempre hay un equipo en el formulario.
  const equipoId = elegido !== null && reservados.some((equipo) => equipo.id === elegido) ? elegido : (reservados[0]?.id ?? null);

  const entregar = () => {
    if (equipoId === null) return;
    setEnviando(true);
    setError(null);
    setEntregado(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(equipoId)}/entrega`, { metodo: "POST" })
      .then((equipo) => {
        setEntregado(equipo);
        setEquipos((lista) => (lista ?? []).map((otro) => (otro.id === equipo.id ? equipo : otro)));
        setElegido(null);
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  return (
    <section aria-labelledby="prestamos-mostrador">
      <h2 id="prestamos-mostrador">Mostrador de IT</h2>
      {equipos && (
        <Tabla
          etiqueta="Equipos del mostrador"
          columnas={COLUMNAS}
          filas={equipos.map((equipo) => {
            const vencido = equipo.estado === "prestado" && vencidos.has(equipo.id);
            return {
              id: equipo.id,
              nombre: equipo.nombre,
              estado: (
                <EtiquetaEstado
                  texto={vencido ? "prestado (vencido)" : equipo.estado}
                  tono={vencido ? "error" : equipo.estado === "disponible" ? "exito" : "neutro"}
                />
              ),
              persona: equipo.persona ?? "",
              devolucion: equipo.devolucion ?? "",
            };
          })}
          vacia="No hay equipos dados de alta."
        />
      )}
      {reservados.length > 0 && (
        <Formulario etiqueta="Entregar un equipo reservado" alEnviar={entregar}>
          <Selector
            etiqueta="Equipo reservado"
            opciones={reservados.map((equipo) => ({ id: equipo.id, texto: `${equipo.nombre} (${equipo.persona ?? ""})` }))}
            valor={equipoId}
            alCambiar={setElegido}
          />
          <Boton variante="primario" enviar desactivado={enviando}>
            Entregar
          </Boton>
        </Formulario>
      )}
      {entregado && (
        <Aviso tipo="exito">
          «{entregado.nombre}» entregado a {entregado.persona} hasta el {entregado.devolucion}.
        </Aviso>
      )}
      {error &&<Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
