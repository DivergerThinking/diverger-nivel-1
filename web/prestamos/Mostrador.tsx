import { useEffect, useState } from "react";
import { api, ErrorDeLaApi, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, EtiquetaEstado, Formulario, Selector, Tabla } from "../kit/index.js";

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
 * devolución de la solicitud. Presta en el mostrador un equipo disponible escribiendo la persona y la fecha de devolución
 * (POST /api/equipos/{id}/prestamo, HU-PRE-03): queda prestado, y si la fecha ya ha pasado aparece entre los vencidos. También elige un equipo prestado y apunta su devolución (POST /api/equipos/{id}/devolucion,
 * HU-PRE-04): queda disponible. Si la API falla, su mensaje tal cual, como el 403 «Solo IT puede hacer esto.».
 */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [entregando, setEntregando] = useState(false);
  const [errorEntrega, setErrorEntrega] = useState<string | null>(null);
  const [entregado, setEntregado] = useState<Equipo | null>(null);
  const [elegidoPrestado, setElegidoPrestado] = useState<string | null>(null);
  const [devolviendo, setDevolviendo] = useState(false);
  const [errorDevolucion, setErrorDevolucion] = useState<string | null>(null);
  const [devuelto, setDevuelto] = useState<Equipo | null>(null);
  const [elegidoDisponible, setElegidoDisponible] = useState<string | null>(null);
  const [persona, setPersona] = useState("");
  const [devolucion, setDevolucion] = useState("");
  const [prestando, setPrestando] = useState(false);
  const [errorPrestamo, setErrorPrestamo] = useState<string | null>(null);
  const [prestado, setPrestado] = useState<Equipo | null>(null);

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
  const prestados = (equipos ?? []).filter((e) => e.estado === "prestado");
  const idPrestado = prestados.some((e) => e.id === elegidoPrestado) ? elegidoPrestado : (prestados[0]?.id ?? null);
  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible");
  const idDisponible = disponibles.some((e) => e.id === elegidoDisponible) ? elegidoDisponible : (disponibles[0]?.id ?? null);

  function limpiarAvisos() {
    setErrorEntrega(null);
    setEntregado(null);
    setErrorDevolucion(null);
    setDevuelto(null);
    setErrorPrestamo(null);
    setPrestado(null);
  }

  function prestar() {
    if (!idDisponible) return;
    setPrestando(true);
    limpiarAvisos();
    const cuerpo = { ...(persona ? { persona } : {}), ...(devolucion ? { devolucion } : {}) };
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(idDisponible)}/prestamo`, { metodo: "POST", cuerpo })
      .then((equipo) => {
        setPrestado(equipo);
        setEquipos((actuales) => (actuales ?? []).map((e) => (e.id === equipo.id ? equipo : e)));
        setPersona("");
        setDevolucion("");
        // Con una devolución anterior a hoy, el préstamo ya está vencido: se vuelven a leer los vencidos.
        api<Vencido[]>(sesion, "/api/prestamos/vencidos").then(setVencidos, (motivo: unknown) => {
          setError(mensaje(motivo));
        });
      })
      .catch((motivo: unknown) => {
        setErrorPrestamo(mensaje(motivo));
        // Otra petición se lo ha llevado a la vez (HU-PRE-05): se vuelve a leer la lista para ver a nombre de quién está.
        if (motivo instanceof ErrorDeLaApi && motivo.status === 409) {
          api<Equipo[]>(sesion, "/api/equipos").then(setEquipos, (otro: unknown) => {
            setError(mensaje(otro));
          });
        }
      })
      .finally(() => {
        setPrestando(false);
      });
  }

  function entregar() {
    if (!id) return;
    setEntregando(true);
    limpiarAvisos();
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

  function devolver() {
    if (!idPrestado) return;
    setDevolviendo(true);
    limpiarAvisos();
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(idPrestado)}/devolucion`, { metodo: "POST" })
      .then((equipo) => {
        setDevuelto(equipo);
        setEquipos((actuales) => (actuales ?? []).map((e) => (e.id === equipo.id ? equipo : e)));
        setVencidos((actuales) => actuales && actuales.filter((v) => v.id !== equipo.id));
      })
      .catch((motivo: unknown) => {
        setErrorDevolucion(mensaje(motivo));
      })
      .finally(() => {
        setDevolviendo(false);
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
      {equipos && disponibles.length > 0 && (
        <Formulario etiqueta="Prestar un equipo" operacion="prestamos.prestarEquipo" alEnviar={prestar}>
          <Selector
            etiqueta="Equipo disponible"
            nombre="id"
            opciones={disponibles.map((e) => ({ id: e.id, texto: e.nombre }))}
            valor={idDisponible}
            alCambiar={setElegidoDisponible}
          />
          <Campo etiqueta="Persona" nombre="persona" tipo="email" valor={persona} alCambiar={setPersona} />
          <Campo etiqueta="Fecha de devolución" nombre="devolucion" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
          <Boton variante="primario" enviar desactivado={prestando}>
            Prestar
          </Boton>
        </Formulario>
      )}
      {errorPrestamo && <Aviso tipo="error">{errorPrestamo}</Aviso>}
      {prestado && (
        <Aviso tipo="exito">
          {`«${prestado.nombre}» queda prestado a ${prestado.persona ?? ""} hasta el ${prestado.devolucion ?? ""}.`}
        </Aviso>
      )}
      {equipos && prestados.length > 0 && (
        <Formulario etiqueta="Apuntar una devolución" operacion="prestamos.registrarDevolucion" alEnviar={devolver}>
          <Selector
            etiqueta="Equipo prestado"
            nombre="id"
            opciones={prestados.map((e) => ({ id: e.id, texto: `${e.nombre} (${e.persona ?? ""})` }))}
            valor={idPrestado}
            alCambiar={setElegidoPrestado}
          />
          <Boton variante="primario" enviar desactivado={devolviendo}>
            Apuntar devolución
          </Boton>
        </Formulario>
      )}
      {errorDevolucion && <Aviso tipo="error">{errorDevolucion}</Aviso>}
      {devuelto && <Aviso tipo="exito">{`«${devuelto.nombre}» queda disponible.`}</Aviso>}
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
