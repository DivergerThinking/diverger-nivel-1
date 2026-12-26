import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, Formulario, Tabla } from "../kit/index.js";

interface EquipoCreado {
  id: string;
  nombre: string;
  estado: string;
}

interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

/**
 * Alta de equipos (spec/contextos/equipos/pantallas.md, «equipos-alta»), solo para IT: al abrirla lee los préstamos
 * vencidos con GET /api/prestamos/vencidos, que responde 403 a quien no es de IT, y los enseña; IT escribe el nombre y
 * lo da de alta con POST /api/equipos. Enseña el equipo creado con su id, nombre y estado, o el mensaje de la API tal cual.
 */
export function AltaEquipos({ sesion }: { sesion: Sesion }) {
  const [nombre, setNombre] = useState("");
  const [creado, setCreado] = useState<EquipoCreado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [errorVencidos, setErrorVencidos] = useState<string | null>(null);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then(setVencidos)
      .catch((motivo: unknown) => {
        setErrorVencidos(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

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
      {errorVencidos && <Aviso tipo="error">{errorVencidos}</Aviso>}
      <Formulario etiqueta="Dar de alta un equipo" operacion="equipos.crearEquipo" alEnviar={darDeAlta}>
        <Campo etiqueta="Nombre del equipo" nombre="nombre" valor={nombre} alCambiar={setNombre} />
        <Boton variante="primario" enviar desactivado={enviando}>
          Dar de alta
        </Boton>
      </Formulario>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {creado && (
        <>
          <Aviso tipo="exito">Equipo dado de alta.</Aviso>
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
      {vencidos && (
        <Tabla
          etiqueta="Préstamos vencidos"
          operacion="prestamos.listarVencidos"
          columnas={[
            { id: "nombre", titulo: "Equipo" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
          ]}
          filas={vencidos.map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }))}
          vacia="No hay préstamos vencidos."
        />
      )}
    </section>
  );
}
