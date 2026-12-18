import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

const COLUMNAS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Equipos (pantalla «prestamos-equipos», HU-ACC-01, HU-INV-02 y HU-PRE-01): quien ha iniciado sesión con Google ve los equipos
 * con su estado (GET /api/equipos) y, si está reservado o prestado, la persona y la fecha de devolución. Elige un equipo
 * disponible, escribe la fecha de devolución y lo pide (POST /api/equipos/{id}/solicitud), que queda reservado a su nombre.
 */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [equipoId, setEquipoId] = useState<string | null>(null);
  const [devolucion, setDevolucion] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errorPedir, setErrorPedir] = useState<string | null>(null);
  const [pedido, setPedido] = useState<Equipo | null>(null);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      });
  }, [sesion]);

  const pedir = () => {
    setErrorPedir(null);
    setPedido(null);
    if (equipoId === null) {
      setErrorPedir("Elige el equipo que quieres pedir.");
      return;
    }
    setEnviando(true);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(equipoId)}/solicitud`, { metodo: "POST", cuerpo: { devolucion } })
      .then((equipo) => {
        setEquipos((anteriores) => anteriores.map((e) => (e.id === equipo.id ? equipo : e)));
        setPedido(equipo);
        setEquipoId(null);
        setDevolucion("");
      })
      .catch((motivo: unknown) => {
        setErrorPedir(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const disponibles = equipos.filter((e) => e.estado === "disponible").map((e) => ({ id: e.id, texto: e.nombre }));

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Tabla
        etiqueta="Equipos"
        operacion="prestamos.listarEquipos"
        columnas={COLUMNAS}
        filas={equipos.map((e) => ({
          id: e.id,
          nombre: e.nombre,
          estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
          persona: e.persona ?? "",
          devolucion: e.devolucion ?? "",
        }))}
        vacia="No hay equipos."
      />
      <Formulario etiqueta="Pedir un equipo" operacion="prestamos.solicitarEquipo" alEnviar={pedir}>
        <Selector etiqueta="Equipo" nombre="id" opciones={disponibles} valor={equipoId} alCambiar={setEquipoId} textoVacio="Elige un equipo disponible" />
        <Campo etiqueta="Fecha de devolución" nombre="devolucion" descripcion="Como AAAA-MM-DD." valor={devolucion} alCambiar={setDevolucion} />
        <Boton variante="primario" enviar desactivado={enviando}>
          Pedir
        </Boton>
      </Formulario>
      {errorPedir && <Aviso tipo="error">{errorPedir}</Aviso>}
      {pedido && (
        <Aviso tipo="exito">
          Has pedido «{pedido.nombre}»: queda reservado a tu nombre hasta el {pedido.devolucion}.
        </Aviso>
      )}
    </section>
  );
}
