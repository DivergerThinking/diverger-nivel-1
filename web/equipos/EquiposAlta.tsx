import { useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, Formulario } from "../kit/index.js";

interface EquipoDado {
  id: string;
  nombre: string;
  estado: string;
}

/** Da de alta un equipo con POST /api/equipos (solo IT) y enseña el equipo creado; si la API falla, enseña su mensaje
 * con el Aviso del sistema de diseño (web/kit/, ADR 0058 del harness). */
export function EquiposAlta({ sesion }: { sesion: Sesion }) {
  const [nombre, setNombre] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [creado, setCreado] = useState<EquipoDado | null>(null);
  const [error, setError] = useState<string | null>(null);

  const alta = () => {
    setEnviando(true);
    setCreado(null);
    setError(null);
    api<EquipoDado>(sesion, "/api/equipos", { metodo: "POST", cuerpo: { nombre } })
      .then((equipo) => {
        setCreado(equipo);
        setNombre("");
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  return (
    <section aria-labelledby="equipos-alta">
      <h2 id="equipos-alta">Alta de equipos</h2>
      <Formulario etiqueta="Dar de alta un equipo" alEnviar={alta}>
        <Campo etiqueta="Nombre del equipo" valor={nombre} alCambiar={setNombre} obligatorio />
        <Boton variante="primario" enviar desactivado={enviando}>Dar de alta</Boton>
      </Formulario>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {creado && (
        <Aviso tipo="exito">{`Equipo «${creado.nombre}» dado de alta con el id ${creado.id} y el estado «${creado.estado}».`}</Aviso>
      )}
    </section>
  );
}
