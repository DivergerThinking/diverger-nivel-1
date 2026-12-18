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

const COLUMNAS_VENCIDOS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Alta de equipos (pantalla «equipos-alta», HU-INV-01): IT escribe el nombre y da de alta el equipo con POST /api/equipos.
 * Enseña también los préstamos vencidos (GET /api/prestamos/vencidos), la operación de lectura que dice que es de IT.
 */
export function AltaEquipo({ sesion }: { sesion: Sesion }) {
  const [nombre, setNombre] = useState("");
  const [creado, setCreado] = useState<EquipoCreado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [vencidos, setVencidos] = useState<Vencido[]>([]);
  const [errorVencidos, setErrorVencidos] = useState<string | null>(null);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then(setVencidos)
      .catch((motivo: unknown) => {
        setErrorVencidos(mensajeDe(motivo));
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
        setError(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  return (
    <section aria-labelledby="equipos-alta">
      <h2 id="equipos-alta">Alta de equipos</h2>
      <Formulario etiqueta="Dar de alta un equipo" operacion="equipos.crearEquipo" alEnviar={darDeAlta}>
        <Campo etiqueta="Nombre del equipo" nombre="nombre" valor={nombre} alCambiar={setNombre} obligatorio />
        <Boton variante="primario" enviar desactivado={enviando}>
          Dar de alta
        </Boton>
      </Formulario>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {creado && (
        <Aviso tipo="exito">
          Equipo «{creado.nombre}» dado de alta. Estado: <EtiquetaEstado texto={creado.estado} tono="exito" />
        </Aviso>
      )}
      <Tabla
        etiqueta="Préstamos vencidos"
        operacion="prestamos.listarVencidos"
        columnas={COLUMNAS_VENCIDOS}
        filas={vencidos.map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }))}
        vacia="No hay préstamos vencidos."
      />
      {errorVencidos && <Aviso tipo="error">{errorVencidos}</Aviso>}
    </section>
  );
}
