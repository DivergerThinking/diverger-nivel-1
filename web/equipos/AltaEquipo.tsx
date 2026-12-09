import { useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, Formulario } from "../kit/index.js";

interface EquipoDadoDeAlta {
  id: string;
  nombre: string;
  estado: string;
}

/**
 * Da de alta un equipo con POST /api/equipos y enseña el equipo creado con su estado. Si la API falla, enseña su mensaje
 * tal cual con el Aviso del sistema de diseño (web/kit/, ADR 0058 del harness).
 */
export function AltaEquipo({ sesion }: { sesion: Sesion }) {
  const [nombre, setNombre] = useState("");
  const [creado, setCreado] = useState<EquipoDadoDeAlta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const dar = async () => {
    setEnviando(true);
    setError(null);
    setCreado(null);
    try {
      setCreado(await api<EquipoDadoDeAlta>(sesion, "/api/equipos", { metodo: "POST", cuerpo: { nombre } }));
    } catch (motivo: unknown) {
      setError(motivo instanceof Error ? motivo.message : String(motivo));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section aria-labelledby="alta-equipo">
      <h2 id="alta-equipo">Alta de equipos</h2>
      <Formulario etiqueta="Dar de alta un equipo" alEnviar={() => void dar()}>
        <Campo etiqueta="Nombre del equipo" valor={nombre} alCambiar={setNombre} obligatorio />
        <Boton variante="primario" enviar desactivado={enviando}>
          Dar de alta
        </Boton>
      </Formulario>
      {creado && <Aviso tipo="exito">Equipo dado de alta: {creado.nombre}, {creado.estado}.</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
