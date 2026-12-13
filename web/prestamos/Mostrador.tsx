import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, ListaVacia, Selector, Tabla } from "../kit/index.js";

/** Un equipo con su estado, como lo devuelve GET /api/equipos (Equipo del contrato de préstamos). */
interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

/** Un préstamo vencido, como lo devuelve GET /api/prestamos/vencidos (Vencido del contrato de préstamos). */
interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

function mensajeDe(motivo: unknown): string {
  return motivo instanceof Error ? motivo.message : String(motivo);
}

/**
 * Mostrador de IT (spec/contextos/prestamos/pantallas.md, prestamos-mostrador), solo para IT: la lista de GET /api/equipos
 * con el nombre, el estado, la persona y la devolución de cada equipo, y los préstamos vencidos de
 * GET /api/prestamos/vencidos. IT elige un equipo reservado y lo entrega con
 * POST /api/equipos/{id}/entrega (HU-PRE-02), o elige uno disponible y lo presta escribiendo la persona y la fecha de
 * devolución con POST /api/equipos/{id}/prestamo (HU-PRE-03), o elige uno prestado y apunta su devolución con
 * POST /api/equipos/{id}/devolucion (HU-PRE-04). Si la API falla, enseña su mensaje tal cual.
 */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [errorEntrega, setErrorEntrega] = useState<string | null>(null);
  const [entregado, setEntregado] = useState<Equipo | null>(null);
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [errorVencidos, setErrorVencidos] = useState<string | null>(null);
  const [elegidoPrestamo, setElegidoPrestamo] = useState<string | null>(null);
  const [persona, setPersona] = useState("");
  const [devolucion, setDevolucion] = useState("");
  const [prestando, setPrestando] = useState(false);
  const [errorPrestamo, setErrorPrestamo] = useState<string | null>(null);
  const [prestado, setPrestado] = useState<Equipo | null>(null);
  const [elegidoDevolucion, setElegidoDevolucion] = useState<string | null>(null);
  const [devolviendo, setDevolviendo] = useState(false);
  const [errorDevolucion, setErrorDevolucion] = useState<string | null>(null);
  const [devuelto, setDevuelto] = useState<Equipo | null>(null);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      });
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then(setVencidos)
      .catch((motivo: unknown) => {
        setErrorVencidos(mensajeDe(motivo));
      });
  }, [sesion]);

  const reservados = (equipos ?? []).filter((equipo) => equipo.estado === "reservado");
  // Sin elegir nada, o si el elegido ya no está reservado, va el primero reservado.
  const id = reservados.some((equipo) => equipo.id === elegido) ? elegido : (reservados[0]?.id ?? null);

  function entregar() {
    if (!id) return;
    setEnviando(true);
    setErrorEntrega(null);
    setEntregado(null);
    void api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(id)}/entrega`, { metodo: "POST" })
      .then((equipo) => {
        setEntregado(equipo);
        setEquipos((anteriores) => (anteriores ?? []).map((otro) => (otro.id === equipo.id ? equipo : otro)));
      })
      .catch((motivo: unknown) => {
        setErrorEntrega(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  }

  const disponibles = (equipos ?? []).filter((equipo) => equipo.estado === "disponible");
  // Sin elegir nada, o si el elegido ya no está disponible, va el primero disponible.
  const idPrestamo = disponibles.some((equipo) => equipo.id === elegidoPrestamo) ? elegidoPrestamo : (disponibles[0]?.id ?? null);

  function prestar() {
    if (!idPrestamo) return;
    setPrestando(true);
    setErrorPrestamo(null);
    setPrestado(null);
    void api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(idPrestamo)}/prestamo`, { metodo: "POST", cuerpo: { persona, devolucion } })
      .then((equipo) => {
        setPrestado(equipo);
        setPersona("");
        setDevolucion("");
        setEquipos((anteriores) => (anteriores ?? []).map((otro) => (otro.id === equipo.id ? equipo : otro)));
        // Un préstamo apuntado con retraso puede estar ya vencido.
        return api<Vencido[]>(sesion, "/api/prestamos/vencidos").then(setVencidos, (motivo: unknown) => {
          setErrorVencidos(mensajeDe(motivo));
        });
      })
      .catch((motivo: unknown) => {
        setErrorPrestamo(mensajeDe(motivo));
      })
      .finally(() => {
        setPrestando(false);
      });
  }

  const prestados = (equipos ?? []).filter((equipo) => equipo.estado === "prestado");
  // Sin elegir nada, o si el elegido ya no está prestado, va el primero prestado.
  const idDevolucion = prestados.some((equipo) => equipo.id === elegidoDevolucion) ? elegidoDevolucion : (prestados[0]?.id ?? null);

  function devolver() {
    if (!idDevolucion) return;
    setDevolviendo(true);
    setErrorDevolucion(null);
    setDevuelto(null);
    void api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(idDevolucion)}/devolucion`, { metodo: "POST" })
      .then((equipo) => {
        setDevuelto(equipo);
        setEquipos((anteriores) => (anteriores ?? []).map((otro) => (otro.id === equipo.id ? equipo : otro)));
        // Si el préstamo estaba vencido, deja de estarlo.
        return api<Vencido[]>(sesion, "/api/prestamos/vencidos").then(setVencidos, (motivo: unknown) => {
          setErrorVencidos(mensajeDe(motivo));
        });
      })
      .catch((motivo: unknown) => {
        setErrorDevolucion(mensajeDe(motivo));
      })
      .finally(() => {
        setDevolviendo(false);
      });
  }

  return (
    <section aria-labelledby="prestamos-mostrador-titulo">
      <h2 id="prestamos-mostrador-titulo">Mostrador de IT</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos del mostrador"
          operacion="prestamos.listarEquipos"
          columnas={[
            { id: "nombre", titulo: "Nombre" },
            { id: "estado", titulo: "Estado" },
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
          ]}
          filas={equipos.map((equipo) => ({
            id: equipo.id,
            nombre: equipo.nombre,
            estado: <EtiquetaEstado texto={equipo.estado} tono={equipo.estado === "disponible" ? "exito" : "neutro"} />,
            persona: equipo.persona ?? "",
            devolucion: equipo.devolucion ?? "",
          }))}
          vacia="Todavía no hay equipos."
        />
      )}
      {equipos && equipos.length > 0 && (
        <>
          <h3>Entregar un equipo reservado</h3>
          {reservados.length > 0 ? (
            <Formulario etiqueta="Entregar un equipo" operacion="prestamos.entregarEquipo" alEnviar={entregar}>
              <Selector
                etiqueta="Equipo reservado"
                nombre="id"
                opciones={reservados.map((equipo) => ({ id: equipo.id, texto: `${equipo.nombre} · ${equipo.persona ?? ""}` }))}
                valor={id}
                alCambiar={setElegido}
              />
              <Boton variante="primario" enviar desactivado={enviando}>
                Entregar
              </Boton>
            </Formulario>
          ) : (
            <ListaVacia mensaje="Ahora no hay ningún equipo reservado para entregar." />
          )}
        </>
      )}
      {errorEntrega && <Aviso tipo="error">{errorEntrega}</Aviso>}
      {entregado && (
        <Aviso tipo="exito">{`«${entregado.nombre}» queda prestado a ${entregado.persona ?? ""} hasta el ${entregado.devolucion ?? ""}.`}</Aviso>
      )}
      {equipos && equipos.length > 0 && (
        <>
          <h3>Prestar un equipo disponible</h3>
          {disponibles.length > 0 ? (
            <Formulario etiqueta="Prestar un equipo" operacion="prestamos.prestarEquipo" alEnviar={prestar}>
              <Selector
                etiqueta="Equipo disponible"
                nombre="id"
                opciones={disponibles.map((equipo) => ({ id: equipo.id, texto: equipo.nombre }))}
                valor={idPrestamo}
                alCambiar={setElegidoPrestamo}
              />
              <Campo etiqueta="Persona" nombre="persona" tipo="email" valor={persona} alCambiar={setPersona} />
              <Campo etiqueta="Fecha de devolución" nombre="devolucion" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
              <Boton variante="primario" enviar desactivado={prestando}>
                Prestar
              </Boton>
            </Formulario>
          ) : (
            <ListaVacia mensaje="Ahora no hay ningún equipo disponible para prestar." />
          )}
        </>
      )}
      {errorPrestamo && <Aviso tipo="error">{errorPrestamo}</Aviso>}
      {prestado && (
        <Aviso tipo="exito">{`«${prestado.nombre}» queda prestado a ${prestado.persona ?? ""} hasta el ${prestado.devolucion ?? ""}.`}</Aviso>
      )}
      {equipos && equipos.length > 0 && (
        <>
          <h3>Apuntar la devolución de un equipo prestado</h3>
          {prestados.length > 0 ? (
            <Formulario etiqueta="Apuntar una devolución" operacion="prestamos.devolverEquipo" alEnviar={devolver}>
              <Selector
                etiqueta="Equipo prestado"
                nombre="id"
                opciones={prestados.map((equipo) => ({ id: equipo.id, texto: `${equipo.nombre} · ${equipo.persona ?? ""}` }))}
                valor={idDevolucion}
                alCambiar={setElegidoDevolucion}
              />
              <Boton variante="primario" enviar desactivado={devolviendo}>
                Apuntar la devolución
              </Boton>
            </Formulario>
          ) : (
            <ListaVacia mensaje="Ahora no hay ningún equipo prestado para devolver." />
          )}
        </>
      )}
      {errorDevolucion && <Aviso tipo="error">{errorDevolucion}</Aviso>}
      {devuelto && <Aviso tipo="exito">{`«${devuelto.nombre}» vuelve a estar disponible.`}</Aviso>}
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
          filas={vencidos.map((vencido) => ({ id: vencido.id, nombre: vencido.nombre, persona: vencido.persona, devolucion: vencido.devolucion }))}
          vacia="No hay préstamos vencidos."
        />
      )}
    </section>
  );
}
