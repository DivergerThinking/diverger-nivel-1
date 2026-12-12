import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, Tabla } from "../kit/index.js";

interface Equipo {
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

const COLUMNAS = [
  { id: "nombre", titulo: "Nombre" },
  { id: "id", titulo: "Id" },
  { id: "estado", titulo: "Estado" },
];

const COLUMNAS_VENCIDOS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

/** Alta de equipos (spec/contextos/equipos/pantallas.md, «equipos-alta»): IT escribe el nombre y da de alta el equipo
 * con POST /api/equipos. Al abrirse lee GET /api/prestamos/vencidos, que solo responde a IT (HU-ACC-02): enseña los
 * vencidos o, si la API lo rechaza, su mensaje tal cual y no deja dar de alta. */
export function AltaDeEquipos({ sesion }: { sesion: Sesion }) {
  const [nombre, setNombre] = useState("");
  const [creado, setCreado] = useState<Equipo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [errorDeAcceso, setErrorDeAcceso] = useState<string | null>(null);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then((lista) => {
        setVencidos(lista);
      })
      .catch((motivo: unknown) => {
        setErrorDeAcceso(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  const darDeAlta = () => {
    setEnviando(true);
    setError(null);
    setCreado(null);
    api<Equipo>(sesion, "/api/equipos", { metodo: "POST", cuerpo: { nombre } })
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

  if (errorDeAcceso) {
    return (
      <section aria-labelledby="equipos-alta">
        <h2 id="equipos-alta">Alta de equipos</h2>
        <Aviso tipo="error">{errorDeAcceso}</Aviso>
      </section>
    );
  }

  return (
    <section aria-labelledby="equipos-alta">
      <h2 id="equipos-alta">Alta de equipos</h2>
      <Formulario etiqueta="Dar de alta un equipo" operacion="equipos.crearEquipo" alEnviar={darDeAlta}>
        <Campo etiqueta="Nombre" nombre="nombre" valor={nombre} alCambiar={setNombre} />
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
            columnas={COLUMNAS}
            filas={[{ id: creado.id, nombre: creado.nombre, estado: <EtiquetaEstado texto={creado.estado} tono="exito" /> }]}
          />
        </>
      )}
      {vencidos && (
        <>
          <h3>Préstamos vencidos</h3>
          <Tabla
            etiqueta="Préstamos vencidos"
            operacion="prestamos.listarVencidos"
            columnas={COLUMNAS_VENCIDOS}
            filas={vencidos.map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }))}
            vacia="No hay préstamos vencidos."
          />
        </>
      )}
    </section>
  );
}
