import { useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, Formulario, Selector, Tabla } from "../kit/index.js";

interface Equipo {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

/**
 * Equipos (spec/contextos/prestamos/pantallas.md, «prestamos-equipos»), para cualquier persona con la sesión iniciada:
 * al abrirla lee los equipos con GET /api/equipos y enseña su nombre y su estado y, si está reservado o prestado, su
 * persona y su devolución. Primero van los disponibles y después los demás, cada grupo por nombre, también después de
 * pedir un equipo o anular una reserva; ese orden lo pone la pantalla, no la API. Al escribir en «Buscar por nombre», la
 * lista se queda con los equipos cuyo nombre contiene lo escrito, sin distinguir mayúsculas ni contar los espacios de los
 * extremos; filtra la pantalla, no la API, y no cambia lo que se puede pedir o anular. La persona elige un equipo disponible, escribe la fecha de devolución y lo pide con
 * POST /api/equipos/{id}/solicitud; el equipo queda reservado a su nombre en la lista. También elige una de sus reservas
 * (solo los equipos reservados a su correo, sin distinguir mayúsculas) y la anula con POST /api/equipos/{id}/anulacion;
 * el equipo queda disponible en la lista. Si la API falla, enseña su mensaje tal cual. Encima de la lista completa, «Mis
 * equipos» enseña los reservados o prestados a su correo, sin distinguir mayúsculas, de la devolución más próxima a la más
 * lejana y, con la misma fecha, por nombre; sale de los equipos ya leídos y la búsqueda no la cambia.
 */
export function Equipos({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [elegido, setElegido] = useState<string | null>(null);
  const [devolucion, setDevolucion] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errorSolicitud, setErrorSolicitud] = useState<string | null>(null);
  const [reservado, setReservado] = useState<Equipo | null>(null);
  const [reservaElegida, setReservaElegida] = useState<string | null>(null);
  const [anulando, setAnulando] = useState(false);
  const [errorAnulacion, setErrorAnulacion] = useState<string | null>(null);
  const [anulado, setAnulado] = useState<Equipo | null>(null);

  useEffect(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible");
  // La API da los equipos por nombre y cada grupo conserva ese orden: solo se ponen delante los disponibles.
  const ordenados = [...disponibles, ...(equipos ?? []).filter((e) => e.estado !== "disponible")];
  const buscado = busqueda.trim().toLowerCase();
  const encontrados = ordenados.filter((e) => e.nombre.toLowerCase().includes(buscado));
  // Sin elegir, o si el elegido ya no está disponible, se pide el primero disponible.
  const id = disponibles.some((e) => e.id === elegido) ? elegido : (disponibles[0]?.id ?? null);

  const actualizar = (equipo: Equipo) => {
    setEquipos((actuales) => (actuales ?? []).map((e) => (e.id === equipo.id ? equipo : e)));
  };

  const limpiarAvisos = () => {
    setErrorSolicitud(null);
    setReservado(null);
    setErrorAnulacion(null);
    setAnulado(null);
  };

  const correo = sesion.persona.email.trim().toLowerCase();
  const aMiNombre = (equipos ?? []).filter((e) => e.estado !== "disponible" && (e.persona ?? "").trim().toLowerCase() === correo);
  // Las fechas son AAAA-MM-DD: por orden de texto, la devolución más próxima va primero.
  const misEquipos = [...aMiNombre].sort(
    (a, b) => (a.devolucion ?? "").localeCompare(b.devolucion ?? "") || a.nombre.localeCompare(b.nombre, "es"),
  );
  const misReservas = aMiNombre.filter((e) => e.estado === "reservado");
  // Sin elegir, o si la elegida ya no es una de sus reservas, se anula la primera.
  const idReserva = misReservas.some((e) => e.id === reservaElegida) ? reservaElegida : (misReservas[0]?.id ?? null);

  const anular = () => {
    if (!idReserva) return;
    setAnulando(true);
    limpiarAvisos();
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(idReserva)}/anulacion`, { metodo: "POST" })
      .then((equipo) => {
        setAnulado(equipo);
        actualizar(equipo);
      })
      .catch((motivo: unknown) => {
        setErrorAnulacion(motivo instanceof Error ? motivo.message : String(motivo));
      })
      .finally(() => {
        setAnulando(false);
      });
  };

  const pedir = () => {
    if (!id) return;
    setEnviando(true);
    limpiarAvisos();
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(id)}/solicitud`, { metodo: "POST", cuerpo: { devolucion } })
      .then((equipo) => {
        setReservado(equipo);
        actualizar(equipo);
        setDevolucion("");
      })
      .catch((motivo: unknown) => {
        setErrorSolicitud(motivo instanceof Error ? motivo.message : String(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <>
          {/* Sin «operacion»: la marca de prestamos.listarEquipos la lleva solo la lista completa, para que sea única. */}
          <section aria-labelledby="prestamos-mis-equipos">
            <h3 id="prestamos-mis-equipos">Mis equipos</h3>
            <Tabla
              etiqueta="Mis equipos"
              columnas={[
                { id: "nombre", titulo: "Equipo" },
                { id: "estado", titulo: "Estado" },
                { id: "devolucion", titulo: "Devolución" },
              ]}
              filas={misEquipos.map((e) => ({ id: e.id, nombre: e.nombre, estado: e.estado, devolucion: e.devolucion ?? "" }))}
              vacia="No tienes ningún equipo reservado ni prestado."
            />
          </section>
          <Campo etiqueta="Buscar por nombre" valor={busqueda} alCambiar={setBusqueda} />
          <Tabla
            etiqueta="Equipos"
            operacion="prestamos.listarEquipos"
            columnas={[
              { id: "nombre", titulo: "Equipo" },
              { id: "estado", titulo: "Estado" },
              { id: "persona", titulo: "Persona" },
              { id: "devolucion", titulo: "Devolución" },
            ]}
            filas={encontrados.map((e) => ({ id: e.id, nombre: e.nombre, estado: e.estado, persona: e.persona ?? "", devolucion: e.devolucion ?? "" }))}
            vacia={equipos.length === 0 ? "Todavía no hay equipos." : "Ningún equipo coincide con la búsqueda."}
          />
          <Formulario etiqueta="Pedir un equipo" operacion="prestamos.pedirEquipo" alEnviar={pedir}>
            <Selector
              etiqueta="Equipo disponible"
              nombre="id"
              opciones={disponibles.map((e) => ({ id: e.id, texto: e.nombre }))}
              valor={id}
              alCambiar={setElegido}
              textoVacio="No hay equipos disponibles"
            />
            <Campo etiqueta="Fecha de devolución" nombre="devolucion" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
            <Boton variante="primario" enviar desactivado={enviando || !id}>
              Pedir
            </Boton>
          </Formulario>
          {errorSolicitud && <Aviso tipo="error">{errorSolicitud}</Aviso>}
          {reservado && (
            <Aviso tipo="exito">
              {`${reservado.nombre} queda reservado a tu nombre hasta el ${reservado.devolucion ?? ""}. Recógelo en IT.`}
            </Aviso>
          )}
          <Formulario etiqueta="Anular mi reserva" operacion="prestamos.anularReserva" alEnviar={anular}>
            <Selector
              etiqueta="Mi reserva"
              nombre="id"
              opciones={misReservas.map((e) => ({ id: e.id, texto: e.nombre }))}
              valor={idReserva}
              alCambiar={setReservaElegida}
              textoVacio="No tienes reservas"
            />
            <Boton variante="peligro" enviar desactivado={anulando || !idReserva}>
              Anular
            </Boton>
          </Formulario>
          {errorAnulacion && <Aviso tipo="error">{errorAnulacion}</Aviso>}
          {anulado && <Aviso tipo="exito">{`Has anulado tu reserva: ${anulado.nombre} queda disponible.`}</Aviso>}
        </>
      )}
    </section>
  );
}
