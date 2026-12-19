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
 * Alta de equipos (equipos-alta, HU-INV-01 y HU-ACC-02): IT escribe el nombre y da de alta el equipo con
 * POST /api/equipos. Enseña los equipos dados de alta con su id, nombre y estado, y los préstamos vencidos de
 * GET /api/prestamos/vencidos, la operación de IT que decide quién ve la pantalla; si la API falla, su mensaje tal cual.
 */
export function AltaEquipo({ sesion }: { sesion: Sesion }) {
  const [nombre, setNombre] = useState("");
  const [creados, setCreados] = useState<EquipoCreado[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const ultimo = creados.at(0);
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [errorVencidos, setErrorVencidos] = useState<string | null>(null);

  // Los préstamos vencidos, que solo puede leer IT (HU-ACC-02): a quien no es de IT, la API le responde 403.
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
    api<EquipoCreado>(sesion, "/api/equipos", { metodo: "POST", cuerpo: { nombre } })
      .then((equipo) => {
        setCreados((antes) => [equipo, ...antes]);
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
        <Campo etiqueta="Nombre" nombre="nombre" valor={nombre} alCambiar={setNombre} />
        <Boton variante="primario" enviar desactivado={enviando}>
          Dar de alta
        </Boton>
      </Formulario>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {ultimo && <Aviso tipo="exito">Equipo «{ultimo.nombre}» dado de alta.</Aviso>}
      {creados.length > 0 && (
        <Tabla
          etiqueta="Equipos dados de alta"
          columnas={[
            { id: "nombre", titulo: "Nombre" },
            { id: "id", titulo: "Id" },
            { id: "estado", titulo: "Estado" },
          ]}
          filas={creados.map((e) => ({ id: e.id, nombre: e.nombre, estado: <EtiquetaEstado texto={e.estado} tono="exito" /> }))}
        />
      )}
      <h3>Préstamos vencidos</h3>
      {errorVencidos && <Aviso tipo="error">{errorVencidos}</Aviso>}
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
