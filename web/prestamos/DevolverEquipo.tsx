import { useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Formulario, Selector } from "../kit/index.js";

interface EquipoPrestado {
  id: string;
  nombre: string;
}

interface EquipoDevuelto {
  nombre: string;
}

/**
 * Apunta la devolución de un equipo prestado con POST /api/equipos/{id}/devolucion: vuelve a estar disponible, sin persona
 * ni fecha de devolución (HU-MOS-02). Si la API falla, enseña su mensaje tal cual con el Aviso del sistema de diseño
 * (web/kit/).
 */
export function DevolverEquipo({
  sesion,
  prestados,
  alDevolver,
}: {
  sesion: Sesion;
  prestados: EquipoPrestado[];
  alDevolver: () => void;
}) {
  const [equipo, setEquipo] = useState<string | null>(null);
  const [devuelto, setDevuelto] = useState<EquipoDevuelto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const devolver = async () => {
    if (equipo === null) return;
    setEnviando(true);
    setError(null);
    setDevuelto(null);
    try {
      setDevuelto(await api<EquipoDevuelto>(sesion, `/api/equipos/${equipo}/devolucion`, { metodo: "POST" }));
      setEquipo(null);
      alDevolver();
    } catch (motivo: unknown) {
      setError(motivo instanceof Error ? motivo.message : String(motivo));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section aria-labelledby="prestamos-devolver">
      <h2 id="prestamos-devolver">Apuntar una devolución</h2>
      <Formulario etiqueta="Apuntar una devolución" alEnviar={() => void devolver()}>
        <Selector
          etiqueta="Equipo prestado"
          opciones={prestados.map((e) => ({ id: e.id, texto: e.nombre }))}
          valor={equipo}
          alCambiar={setEquipo}
          obligatorio
        />
        <Boton variante="primario" enviar desactivado={enviando || equipo === null}>
          Apuntar devolución
        </Boton>
      </Formulario>
      {devuelto && <Aviso tipo="exito">Devolución apuntada: {devuelto.nombre} vuelve a estar disponible.</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
