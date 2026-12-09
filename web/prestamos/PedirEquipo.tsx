import { useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, Formulario, Selector } from "../kit/index.js";

interface EquipoDisponible {
  id: string;
  nombre: string;
}

interface EquipoReservado {
  nombre: string;
  devolucion: string;
}

/**
 * Pide un equipo disponible con POST /api/equipos/{id}/solicitud: queda reservado a nombre de quien lo pide hasta que IT
 * lo entrega (HU-SOL-01). Si la API falla, enseña su mensaje tal cual con el Aviso del sistema de diseño (web/kit/).
 */
export function PedirEquipo({
  sesion,
  disponibles,
  alPedir,
}: {
  sesion: Sesion;
  disponibles: EquipoDisponible[];
  alPedir: () => void;
}) {
  const [equipo, setEquipo] = useState<string | null>(null);
  const [devolucion, setDevolucion] = useState("");
  const [reservado, setReservado] = useState<EquipoReservado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const pedir = async () => {
    if (equipo === null) return;
    setEnviando(true);
    setError(null);
    setReservado(null);
    try {
      setReservado(await api<EquipoReservado>(sesion, `/api/equipos/${equipo}/solicitud`, { metodo: "POST", cuerpo: { devolucion } }));
      setEquipo(null);
      alPedir();
    } catch (motivo: unknown) {
      setError(motivo instanceof Error ? motivo.message : String(motivo));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section aria-labelledby="prestamos-pedir">
      <h2 id="prestamos-pedir">Pedir un equipo</h2>
      <Formulario etiqueta="Pedir un equipo" alEnviar={() => void pedir()}>
        <Selector
          etiqueta="Equipo"
          opciones={disponibles.map((e) => ({ id: e.id, texto: e.nombre }))}
          valor={equipo}
          alCambiar={setEquipo}
          obligatorio
        />
        <Campo etiqueta="Fecha de devolución" tipo="date" valor={devolucion} alCambiar={setDevolucion} obligatorio />
        <Boton variante="primario" enviar desactivado={enviando || equipo === null}>
          Pedir
        </Boton>
      </Formulario>
      {reservado && (
        <Aviso tipo="exito">
          Equipo reservado: {reservado.nombre}, para devolver el {reservado.devolucion}.
        </Aviso>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
