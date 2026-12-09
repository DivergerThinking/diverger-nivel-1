import { useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario } from "../kit/index.js";

interface EquipoCreado {
  id: string;
  nombre: string;
  estado: "disponible";
}

/** IT da de alta un equipo con su nombre (POST /api/equipos) y ve su nombre y su estado; si la API falla, su mensaje. */
export function AltaEquipos({ sesion }: { sesion: Sesion }) {
  const [nombre, setNombre] = useState("");
  const [creado, setCreado] = useState<EquipoCreado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const darDeAlta = () => {
    setEnviando(true);
    setError(null);
    setCreado(null);
    api<EquipoCreado>(sesion, "/api/equipos", { metodo: "POST", cuerpo: { nombre } })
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
      <Formulario etiqueta="Dar de alta un equipo" alEnviar={darDeAlta}>
        <Campo etiqueta="Nombre del equipo" valor={nombre} alCambiar={setNombre} />
        <Boton variante="primario" enviar desactivado={enviando}>
          Dar de alta
        </Boton>
      </Formulario>
      {creado && (
        <Aviso tipo="exito">
          <p>{`«${creado.nombre}» dado de alta.`}</p>
          <EtiquetaEstado texto={creado.estado} tono="exito" />
        </Aviso>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
