import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Formulario, Selector, Tabla } from "../kit/index.js";

interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

/**
 * Mostrador de IT (spec/contextos/prestamos/pantallas.md, «prestamos-mostrador»), solo para IT: al abrirla lee los
 * préstamos vencidos con GET /api/prestamos/vencidos, que responde 403 «Solo IT puede hacer esto.» a quien no es de IT,
 * y los equipos con GET /api/equipos, con su nombre, estado, persona y devolución. IT elige un equipo reservado y lo
 * entrega con POST /api/equipos/{id}/entrega; el equipo queda prestado en la lista. Si la API falla, enseña su mensaje
 * tal cual.
 */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [entregando, setEntregando] = useState(false);
  const [errorEntrega, setErrorEntrega] = useState<string | null>(null);
  const [entregado, setEntregado] = useState<Equipo | null>(null);

  useEffect(() => {
    const fallo = (motivo: unknown) => {
      setError(motivo instanceof Error ? motivo.message : String(motivo));
    };
    api<Vencido[]>(sesion, "/api/prestamos/vencidos").then(setVencidos).catch(fallo);
    api<Equipo[]>(sesion, "/api/equipos").then(setEquipos).catch(fallo);
  }, [sesion]);

  const reservados = (equipos ?? []).filter((e) => e.estado === "reservado");
  // Sin elegir, o si el elegido ya no está reservado, se entrega el primero reservado.
  const id = reservados.some((e) => e.id === elegido) ? elegido : (reservados[0]?.id ?? null);

  const entregar = () => {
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
        setErrorEntrega(motivo instanceof Error ? motivo.message : String(motivo));
      })
      .finally(() => {
        setEntregando(false);
      });
  };

  return (
    <section aria-labelledby="prestamos-mostrador">
      <h2 id="prestamos-mostrador">Mostrador de IT</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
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
      {equipos && (
        <>
          <Tabla
            etiqueta="Equipos del mostrador"
            operacion="prestamos.listarEquipos"
            columnas={[
              { id: "nombre", titulo: "Equipo" },
              { id: "estado", titulo: "Estado" },
              { id: "persona", titulo: "Persona" },
              { id: "devolucion", titulo: "Devolución" },
            ]}
            filas={equipos.map((e) => ({ id: e.id, nombre: e.nombre, estado: e.estado, persona: e.persona ?? "", devolucion: e.devolucion ?? "" }))}
            vacia="Todavía no hay equipos."
          />
          <Formulario etiqueta="Entregar un equipo" operacion="prestamos.entregarEquipo" alEnviar={entregar}>
            <Selector
              etiqueta="Equipo reservado"
              nombre="id"
              opciones={reservados.map((e) => ({ id: e.id, texto: `${e.nombre} (${e.persona ?? ""})` }))}
              valor={id}
              alCambiar={setElegido}
              textoVacio="No hay equipos reservados"
            />
            <Boton variante="primario" enviar desactivado={entregando || !id}>
              Entregar
            </Boton>
          </Formulario>
          {errorEntrega && <Aviso tipo="error">{errorEntrega}</Aviso>}
          {entregado && (
            <Aviso tipo="exito">
              {`${entregado.nombre} queda prestado a ${entregado.persona ?? ""} hasta el ${entregado.devolucion ?? ""}.`}
            </Aviso>
          )}
        </>
      )}
    </section>
  );
}
