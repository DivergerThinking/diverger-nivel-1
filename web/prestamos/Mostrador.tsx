import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, EtiquetaEstado, Formulario, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

const mensaje = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Mostrador de IT (prestamos-mostrador, HU-ACC-02, HU-PRE-02): solo IT. Enseña los equipos de GET /api/equipos con su
 * nombre, estado, persona y devolución, y los préstamos vencidos de GET /api/prestamos/vencidos, que solo puede leer IT.
 * El técnico elige un equipo reservado y lo entrega (POST /api/equipos/{id}/entrega): queda prestado con la persona y la
 * devolución de la solicitud. Si la API falla, su mensaje tal cual, como el 403 «Solo IT puede hacer esto.».
 */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [entregando, setEntregando] = useState(false);
  const [errorEntrega, setErrorEntrega] = useState<string | null>(null);
  const [entregado, setEntregado] = useState<Equipo | null>(null);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(mensaje(motivo));
      });
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then(setVencidos)
      .catch((motivo: unknown) => {
        setError(mensaje(motivo));
      });
  }, [sesion]);

  const reservados = (equipos ?? []).filter((e) => e.estado === "reservado");
  const id = reservados.some((e) => e.id === elegido) ? elegido : (reservados[0]?.id ?? null);

  function entregar() {
    if (!id) return;
    setEntregando(true);
    setErrorEntrega(null);
    setEntregado(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(id)}/entrega`, { metodo: "POST" })
      .then((equipo) => {
        setEntregado(equipo);
        setEquipos((actuales) => (actuales ?? []).map((e) => (e.id === equipo.id ? equipo : e)));
      })
      .catch((motivo: unknown) => {
        setErrorEntrega(mensaje(motivo));
      })
      .finally(() => {
        setEntregando(false);
      });
  }

  return (
    <section aria-labelledby="prestamos-mostrador">
      <h2 id="prestamos-mostrador">Mostrador de IT</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos"
          operacion="prestamos.listarEquipos"
          columnas={[
            { id: "nombre", titulo: "Equipo" },
            { id: "estado", titulo: "Estado" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
          ]}
          filas={equipos.map((e) => ({
            id: e.id,
            nombre: e.nombre,
            estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
            persona: e.persona ?? "",
            devolucion: e.devolucion ?? "",
          }))}
          vacia="No hay equipos."
        />
      )}
      {equipos && reservados.length > 0 && (
        <Formulario etiqueta="Entregar un equipo" operacion="prestamos.entregarEquipo" alEnviar={entregar}>
          <Selector
            etiqueta="Equipo reservado"
            nombre="id"
            opciones={reservados.map((e) => ({ id: e.id, texto: `${e.nombre} (${e.persona ?? ""})` }))}
            valor={id}
            alCambiar={setElegido}
          />
          <Boton variante="primario" enviar desactivado={entregando}>
            Entregar
          </Boton>
        </Formulario>
      )}
      {errorEntrega && <Aviso tipo="error">{errorEntrega}</Aviso>}
      {entregado && (
        <Aviso tipo="exito">
          {`«${entregado.nombre}» queda prestado a ${entregado.persona ?? ""} hasta el ${entregado.devolucion ?? ""}.`}
        </Aviso>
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
