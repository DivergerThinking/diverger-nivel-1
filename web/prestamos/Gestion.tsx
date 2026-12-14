import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, ListaVacia, Selector, Tabla } from "../kit/index.js";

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

const mensajeDe = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Gestión de préstamos (pantalla «prestamos-gestion», solo IT): los equipos de GET /api/equipos con su nombre, estado,
 * persona y devolución. IT elige un equipo reservado y lo entrega con POST /api/equipos/{id}/entrega, y pasa a prestado
 * con la persona y la fecha de la solicitud (HU-PRE-02). También presta un equipo disponible en el mostrador a la persona
 * que indica, hasta la fecha de devolución, con POST /api/equipos/{id}/prestamo (HU-PRE-03), y apunta la devolución de
 * uno prestado con POST /api/equipos/{id}/devolucion, que lo deja disponible, viendo los préstamos vencidos de
 * GET /api/prestamos/vencidos para saber cuáles reclamar (HU-PRE-04). Si la API falla, enseña su mensaje tal cual.
 */
export function Gestion({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recargas, setRecargas] = useState(0);
  const [elegido, setElegido] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [errorEntrega, setErrorEntrega] = useState<string | null>(null);
  const [entregado, setEntregado] = useState<Equipo | null>(null);
  const [elegidoPrestamo, setElegidoPrestamo] = useState<string | null>(null);
  const [persona, setPersona] = useState("");
  const [devolucion, setDevolucion] = useState("");
  const [errorPrestamo, setErrorPrestamo] = useState<string | null>(null);
  const [prestado, setPrestado] = useState<Equipo | null>(null);
  const [elegidoDevolucion, setElegidoDevolucion] = useState<string | null>(null);
  const [errorDevolucion, setErrorDevolucion] = useState<string | null>(null);
  const [devuelto, setDevuelto] = useState<Equipo | null>(null);
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [errorVencidos, setErrorVencidos] = useState<string | null>(null);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(mensajeDe(motivo));
      });
  }, [sesion, recargas]);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then((lista) => {
        setVencidos(lista);
        setErrorVencidos(null);
      })
      .catch((motivo: unknown) => {
        setErrorVencidos(mensajeDe(motivo));
      });
  }, [sesion, recargas]);

  const reservados = (equipos ?? []).filter((e) => e.estado === "reservado");
  const id = reservados.some((e) => e.id === elegido) ? elegido : (reservados[0]?.id ?? null);

  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible");
  const idPrestamo = disponibles.some((e) => e.id === elegidoPrestamo) ? elegidoPrestamo : (disponibles[0]?.id ?? null);

  const prestados = (equipos ?? []).filter((e) => e.estado === "prestado");
  const idDevolucion = prestados.some((e) => e.id === elegidoDevolucion) ? elegidoDevolucion : (prestados[0]?.id ?? null);

  const limpiarResultados = () => {
    setErrorEntrega(null);
    setEntregado(null);
    setErrorPrestamo(null);
    setPrestado(null);
    setErrorDevolucion(null);
    setDevuelto(null);
  };

  const entregar = () => {
    if (!id) return;
    setEnviando(true);
    limpiarResultados();
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(id)}/entrega`, { metodo: "POST" })
      .then((equipo) => {
        setEntregado(equipo);
        setRecargas((n) => n + 1);
      })
      .catch((motivo: unknown) => {
        setErrorEntrega(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const prestar = () => {
    if (!idPrestamo) return;
    setEnviando(true);
    limpiarResultados();
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(idPrestamo)}/prestamo`, { metodo: "POST", cuerpo: { persona, devolucion } })
      .then((equipo) => {
        setPrestado(equipo);
        setPersona("");
        setDevolucion("");
        setRecargas((n) => n + 1);
      })
      .catch((motivo: unknown) => {
        setErrorPrestamo(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const devolver = () => {
    if (!idDevolucion) return;
    setEnviando(true);
    limpiarResultados();
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(idDevolucion)}/devolucion`, { metodo: "POST" })
      .then((equipo) => {
        setDevuelto(equipo);
        setRecargas((n) => n + 1);
      })
      .catch((motivo: unknown) => {
        setErrorDevolucion(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  return (
    <section aria-labelledby="prestamos-gestion">
      <h2 id="prestamos-gestion">Gestión de préstamos</h2>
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
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <>
          <h3>Entregar un equipo reservado</h3>
          {reservados.length > 0 ? (
            <Formulario etiqueta="Entregar un equipo" operacion="prestamos.entregarEquipo" alEnviar={entregar}>
              <Selector
                etiqueta="Equipo reservado"
                nombre="id"
                opciones={reservados.map((e) => ({ id: e.id, texto: `${e.nombre} (${e.persona ?? ""}, hasta el ${e.devolucion ?? ""})` }))}
                valor={id}
                alCambiar={setElegido}
              />
              <Boton variante="primario" enviar desactivado={enviando}>
                Entregar
              </Boton>
            </Formulario>
          ) : (
            <ListaVacia mensaje="No hay equipos reservados para entregar." />
          )}
          {errorEntrega && <Aviso tipo="error">{errorEntrega}</Aviso>}
          {entregado && (
            <Aviso tipo="exito">
              Has entregado el {entregado.nombre} a {entregado.persona}: queda prestado hasta el {entregado.devolucion}.
            </Aviso>
          )}
          <h3>Prestar un equipo en el mostrador</h3>
          {disponibles.length > 0 ? (
            <Formulario etiqueta="Prestar un equipo" operacion="prestamos.prestarEquipo" alEnviar={prestar}>
              <Selector
                etiqueta="Equipo disponible"
                nombre="id"
                opciones={disponibles.map((e) => ({ id: e.id, texto: e.nombre }))}
                valor={idPrestamo}
                alCambiar={setElegidoPrestamo}
              />
              <Campo etiqueta="Persona" nombre="persona" tipo="email" valor={persona} alCambiar={setPersona} />
              <Campo etiqueta="Fecha de devolución" nombre="devolucion" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
              <Boton variante="primario" enviar desactivado={enviando}>
                Prestar
              </Boton>
            </Formulario>
          ) : (
            <ListaVacia mensaje="No hay equipos disponibles para prestar." />
          )}
          {errorPrestamo && <Aviso tipo="error">{errorPrestamo}</Aviso>}
          {prestado && (
            <Aviso tipo="exito">
              Has prestado el {prestado.nombre} a {prestado.persona} hasta el {prestado.devolucion}.
            </Aviso>
          )}
          <h3>Apuntar una devolución</h3>
          {prestados.length > 0 ? (
            <Formulario etiqueta="Apuntar una devolución" operacion="prestamos.registrarDevolucion" alEnviar={devolver}>
              <Selector
                etiqueta="Equipo prestado"
                nombre="id"
                opciones={prestados.map((e) => ({ id: e.id, texto: `${e.nombre} (${e.persona ?? ""}, hasta el ${e.devolucion ?? ""})` }))}
                valor={idDevolucion}
                alCambiar={setElegidoDevolucion}
              />
              <Boton variante="primario" enviar desactivado={enviando}>
                Apuntar devolución
              </Boton>
            </Formulario>
          ) : (
            <ListaVacia mensaje="No hay equipos prestados para devolver." />
          )}
          {errorDevolucion && <Aviso tipo="error">{errorDevolucion}</Aviso>}
          {devuelto && <Aviso tipo="exito">Has apuntado la devolución del {devuelto.nombre}: vuelve a estar {devuelto.estado}.</Aviso>}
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
        </>
      )}
    </section>
  );
}
