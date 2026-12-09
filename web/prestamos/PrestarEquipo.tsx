import { useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, Formulario, Selector } from "../kit/index.js";

interface EquipoDisponible {
  id: string;
  nombre: string;
}

interface EquipoPrestado {
  nombre: string;
  persona: string;
  devolucion: string;
}

/**
 * Presta un equipo disponible en el mostrador con POST /api/equipos/{id}/prestamo: IT indica la persona y la fecha de
 * devolución, que puede ser anterior a hoy (HU-MOS-01). Si la API falla, enseña su mensaje tal cual con el Aviso del sistema
 * de diseño (web/kit/).
 */
export function PrestarEquipo({
  sesion,
  disponibles,
  alPrestar,
}: {
  sesion: Sesion;
  disponibles: EquipoDisponible[];
  alPrestar: () => void;
}) {
  const [equipo, setEquipo] = useState<string | null>(null);
  const [persona, setPersona] = useState("");
  const [devolucion, setDevolucion] = useState("");
  const [prestado, setPrestado] = useState<EquipoPrestado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const prestar = async () => {
    if (equipo === null) return;
    setEnviando(true);
    setError(null);
    setPrestado(null);
    try {
      setPrestado(await api<EquipoPrestado>(sesion, `/api/equipos/${equipo}/prestamo`, { metodo: "POST", cuerpo: { persona, devolucion } }));
      setEquipo(null);
      alPrestar();
    } catch (motivo: unknown) {
      setError(motivo instanceof Error ? motivo.message : String(motivo));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section aria-labelledby="prestamos-prestar">
      <h2 id="prestamos-prestar">Prestar un equipo en el mostrador</h2>
      <Formulario etiqueta="Prestar un equipo en el mostrador" alEnviar={() => void prestar()}>
        <Selector
          etiqueta="Equipo disponible"
          opciones={disponibles.map((e) => ({ id: e.id, texto: e.nombre }))}
          valor={equipo}
          alCambiar={setEquipo}
          obligatorio
        />
        <Campo etiqueta="Persona" tipo="email" valor={persona} alCambiar={setPersona} obligatorio />
        <Campo etiqueta="Fecha de devolución" tipo="date" valor={devolucion} alCambiar={setDevolucion} obligatorio />
        <Boton variante="primario" enviar desactivado={enviando || equipo === null}>
          Prestar
        </Boton>
      </Formulario>
      {prestado && (
        <Aviso tipo="exito">
          Equipo prestado: {prestado.nombre}, a {prestado.persona} hasta el {prestado.devolucion}.
        </Aviso>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
