import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, Formulario } from "../kit/index.js";

interface EquipoNuevo {
  id: string;
  nombre: string;
  estado: string;
}

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Pantalla «equipos-alta» (spec/contextos/equipos/pantallas.md): IT da de alta un equipo con POST /api/equipos. Al
 * abrirla comprueba con prestamos.listarVencidos que la persona es de IT; si no, enseña el mensaje de la API.
 */
export function AltaEquipo({ sesion }: { sesion: Sesion }) {
  const [nombre, setNombre] = useState("");
  const [creado, setCreado] = useState<EquipoNuevo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorAcceso, setErrorAcceso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    void api<unknown>(sesion, "/api/prestamos/vencidos").catch((motivo: unknown) => {
      setErrorAcceso(mensajeDe(motivo));
    });
  }, [sesion]);

  const darDeAlta = () => {
    setEnviando(true);
    setError(null);
    setCreado(null);
    void api<EquipoNuevo>(sesion, "/api/equipos", { metodo: "POST", cuerpo: { nombre } })
      .then((equipo) => {
        setCreado(equipo);
        setNombre("");
      })
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  return (
    <section aria-labelledby="equipos-alta">
      <h2 id="equipos-alta">Dar de alta un equipo</h2>
      <div data-operacion="prestamos.listarVencidos">
        {errorAcceso && <Aviso tipo="error">{errorAcceso}</Aviso>}
        <Formulario etiqueta="Dar de alta un equipo" operacion="equipos.crearEquipo" alEnviar={darDeAlta}>
          <Campo etiqueta="Nombre del equipo" nombre="nombre" valor={nombre} alCambiar={setNombre} />
          <Boton variante="primario" enviar desactivado={enviando}>
            Dar de alta
          </Boton>
        </Formulario>
      </div>
      {creado && (
        <Aviso tipo="exito">
          Equipo «{creado.nombre}» dado de alta, en estado {creado.estado}.
        </Aviso>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
