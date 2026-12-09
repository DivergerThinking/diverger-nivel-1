import { useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, Tabla } from "../kit/index.js";

interface EquipoDadoDeAlta {
  id: string;
  nombre: string;
  estado: string;
}

const COLUMNAS = [
  { id: "codigo", titulo: "Id" },
  { id: "nombre", titulo: "Nombre" },
  { id: "estado", titulo: "Estado" },
];

/** Da de alta un equipo con POST /api/equipos y enseña el equipo creado; si la API falla, enseña su mensaje con el
 * Aviso del sistema de diseño (web/kit/, ADR 0058 del harness). */
export function AltaDeEquipos({ sesion }: { sesion: Sesion }) {
  const [nombre, setNombre] = useState("");
  const [alta, setAlta] = useState<EquipoDadoDeAlta | null>(null);
  const [error, setError] = useState<string | null>(null);

  const darDeAlta = () => {
    setAlta(null);
    setError(null);
    api<EquipoDadoDeAlta>(sesion, "/api/equipos", { metodo: "POST", cuerpo: { nombre } })
      .then((equipo) => {
        setAlta(equipo);
        setNombre("");
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  };

  return (
    <section aria-labelledby="alta-de-equipos">
      <h2 id="alta-de-equipos">Alta de equipos</h2>
      <Formulario etiqueta="Dar de alta un equipo" alEnviar={darDeAlta}>
        <Campo etiqueta="Nombre del equipo" valor={nombre} alCambiar={setNombre} obligatorio />
        <Boton variante="primario" enviar>
          Dar de alta
        </Boton>
      </Formulario>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {alta && (
        <Tabla
          etiqueta="Equipo dado de alta"
          columnas={COLUMNAS}
          filas={[
            {
              id: alta.id,
              codigo: alta.id,
              nombre: alta.nombre,
              estado: <EtiquetaEstado texto={alta.estado} tono="exito" />,
            },
          ]}
        />
      )}
    </section>
  );
}
