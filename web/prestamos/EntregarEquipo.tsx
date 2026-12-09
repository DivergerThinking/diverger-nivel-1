import { useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Formulario, Selector } from "../kit/index.js";

interface EquipoReservado {
  id: string;
  nombre: string;
}

interface EquipoEntregado {
  nombre: string;
  persona: string;
  devolucion: string;
}

/**
 * Entrega un equipo reservado con POST /api/equipos/{id}/entrega: pasa a prestado con la misma persona y fecha de
 * devolución de la solicitud (HU-SOL-03). Si la API falla, enseña su mensaje tal cual con el Aviso del sistema de diseño
 * (web/kit/).
 */
export function EntregarEquipo({
  sesion,
  reservados,
  alEntregar,
}: {
  sesion: Sesion;
  reservados: EquipoReservado[];
  alEntregar: () => void;
}) {
  const [equipo, setEquipo] = useState<string | null>(null);
  const [entregado, setEntregado] = useState<EquipoEntregado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const entregar = async () => {
    if (equipo === null) return;
    setEnviando(true);
    setError(null);
    setEntregado(null);
    try {
      setEntregado(await api<EquipoEntregado>(sesion, `/api/equipos/${equipo}/entrega`, { metodo: "POST" }));
      setEquipo(null);
      alEntregar();
    } catch (motivo: unknown) {
      setError(motivo instanceof Error ? motivo.message : String(motivo));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section aria-labelledby="prestamos-entregar">
      <h2 id="prestamos-entregar">Entregar un equipo</h2>
      <Formulario etiqueta="Entregar un equipo" alEnviar={() => void entregar()}>
        <Selector
          etiqueta="Equipo reservado"
          opciones={reservados.map((e) => ({ id: e.id, texto: e.nombre }))}
          valor={equipo}
          alCambiar={setEquipo}
          obligatorio
        />
        <Boton variante="primario" enviar desactivado={enviando || equipo === null}>
          Entregar
        </Boton>
      </Formulario>
      {entregado && (
        <Aviso tipo="exito">
          Equipo entregado: {entregado.nombre}, a {entregado.persona} hasta el {entregado.devolucion}.
        </Aviso>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
