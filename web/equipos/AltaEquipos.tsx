import { useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, Formulario } from "../kit/index.js";

interface EquipoCreado {
  id: string;
  nombre: string;
  estado: string;
}

/** Da de alta un equipo con POST /api/equipos; si la API falla, enseña su mensaje tal cual. */
export function AltaEquipos({ sesion }: { sesion: Sesion }) {
  const [nombre, setNombre] = useState("");
  const [creado, setCreado] = useState<EquipoCreado | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dar = () => {
    setError(null);
    setCreado(null);
    api<EquipoCreado>(sesion, "/api/equipos", { metodo: "POST", cuerpo: { nombre } })
      .then((equipo) => {
        setCreado(equipo);
        setNombre("");
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  };

  return (
    <section aria-labelledby="equipos-alta">
      <h2 id="equipos-alta">Alta de equipos</h2>
      <Formulario etiqueta="Dar de alta un equipo" alEnviar={dar}>
        <Campo etiqueta="Nombre del equipo" valor={nombre} alCambiar={setNombre} />
        <Boton variante="primario" enviar>
          Dar de alta
        </Boton>
      </Formulario>
      {creado && <Aviso tipo="exito">{`${creado.nombre}: ${creado.estado}`}</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
