import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, Formulario, Tabla } from "../kit/index.js";

/** El equipo creado, como lo devuelve POST /api/equipos (EquipoCreado del contrato de equipos). */
interface EquipoCreado {
  id: string;
  nombre: string;
  estado: "disponible";
}

function mensajeDe(motivo: unknown): string {
  return motivo instanceof Error ? motivo.message : String(motivo);
}

/**
 * Alta de equipos (spec/contextos/equipos/pantallas.md, equipos-alta), solo para IT: antes de enseñar el formulario
 * pregunta a GET /api/prestamos/vencidos, que responde 403 «Solo IT puede hacer esto.» a quien no es de IT (HU-ACC-02).
 * El alta va a POST /api/equipos; si la API falla, enseña su mensaje tal cual.
 */
export function AltaEquipo({ sesion }: { sesion: Sesion }) {
  const [esIt, setEsIt] = useState(false);
  const [errorDeAcceso, setErrorDeAcceso] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [creado, setCreado] = useState<EquipoCreado | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<unknown>(sesion, "/api/prestamos/vencidos")
      .then(() => {
        setEsIt(true);
      })
      .catch((motivo: unknown) => {
        setErrorDeAcceso(mensajeDe(motivo));
      });
  }, [sesion]);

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
        setError(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  }

  return (
    <section aria-labelledby="equipos-alta-titulo">
      <h2 id="equipos-alta-titulo">Alta de equipos</h2>
      <div data-operacion="prestamos.listarVencidos">
        {errorDeAcceso && <Aviso tipo="error">{errorDeAcceso}</Aviso>}
        {esIt && (
          <Formulario etiqueta="Dar de alta un equipo" operacion="equipos.crearEquipo" alEnviar={darDeAlta}>
            <Campo etiqueta="Nombre del equipo" nombre="nombre" valor={nombre} alCambiar={setNombre} />
            <Boton variante="primario" enviar desactivado={enviando}>
              Dar de alta
            </Boton>
          </Formulario>
        )}
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {creado && (
        <>
          <Aviso tipo="exito">{`Equipo «${creado.nombre}» dado de alta.`}</Aviso>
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
