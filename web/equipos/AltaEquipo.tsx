import { useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, Formulario, Tabla } from "../kit/index.js";

interface EquipoCreado {
  id: string;
  nombre: string;
  estado: string;
}

/** Alta de equipos (spec/contextos/equipos/pantallas.md, HU-INV-01): IT escribe el nombre y lo da de alta con
 * POST /api/equipos; enseña el equipo creado o el mensaje de error de la API tal cual. */
export function AltaEquipo({ sesion }: { sesion: Sesion }) {
  const [nombre, setNombre] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [creado, setCreado] = useState<EquipoCreado | null>(null);
  const [error, setError] = useState<string | null>(null);

  function darDeAlta() {
    setEnviando(true);
    setError(null);
    setCreado(null);
    void api<EquipoCreado>(sesion, "/api/equipos", { metodo: "POST", cuerpo: { nombre } })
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
  }

  return (
    <section aria-labelledby="equipos-alta">
      <h2 id="equipos-alta">Alta de equipos</h2>
      <Formulario etiqueta="Dar de alta un equipo" alEnviar={darDeAlta}>
        <Campo etiqueta="Nombre del equipo" valor={nombre} alCambiar={setNombre} />
        <Boton variante="primario" enviar desactivado={enviando}>
          Dar de alta
        </Boton>
      </Formulario>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {creado && (
        <>
          <Aviso tipo="exito">Equipo «{creado.nombre}» dado de alta.</Aviso>
          <Tabla
            etiqueta="Equipo dado de alta"
            columnas={[
              { id: "nombre", titulo: "Nombre" },
              { id: "id", titulo: "Id" },
              { id: "estado", titulo: "Estado" },
            ]}
            filas={[{ id: creado.id, nombre: creado.nombre, estado: creado.estado }]}
          />
        </>
      )}
    </section>
  );
}
