import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, Tabla } from "../kit/index.js";

interface EquipoCreado {
  id: string;
  nombre: string;
  estado: "disponible";
}

interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

/**
 * Alta de equipos (spec/contextos/equipos/pantallas.md, «equipos-alta»): IT escribe el nombre y da de alta el equipo
 * con POST /api/equipos. Enseña el equipo nuevo o, si la API falla, su mensaje tal cual. Al abrirla lee
 * GET /api/prestamos/vencidos, la operación que dice que la persona es de IT (HU-ACC-02), y enseña su resultado.
 */
export function AltaEquipo({ sesion }: { sesion: Sesion }) {
  const [nombre, setNombre] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [creado, setCreado] = useState<EquipoCreado | null>(null);
  const [error, setError] = useState<string | null>(null);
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
      <Formulario etiqueta="Dar de alta un equipo" operacion="equipos.crearEquipo" alEnviar={darDeAlta}>
        <Campo etiqueta="Nombre del equipo" nombre="nombre" valor={nombre} alCambiar={setNombre} />
        <Boton variante="primario" enviar desactivado={enviando}>
          Dar de alta
        </Boton>
      </Formulario>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {creado && (
        <>
          <Aviso tipo="exito">Equipo «{creado.nombre}» dado de alta.</Aviso>
          <dl aria-label="Equipo dado de alta">
            <dt>Id</dt>
            <dd>{creado.id}</dd>
            <dt>Nombre</dt>
            <dd>{creado.nombre}</dd>
            <dt>Estado</dt>
            <dd>
              <EtiquetaEstado texto={creado.estado} tono="exito" />
            </dd>
          </dl>
        </>
      )}
      <h3>Préstamos vencidos</h3>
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
      {errorVencidos && <Aviso tipo="error">{errorVencidos}</Aviso>}
    </section>
  );
}
