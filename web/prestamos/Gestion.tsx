import { useCallback, useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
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
 * Gestión de préstamos (spec/contextos/prestamos/pantallas.md, «prestamos-gestion»): solo para IT. Al abrirla lee
 * GET /api/prestamos/vencidos, la operación que dice que la persona es de IT (HU-ACC-02), y GET /api/equipos, con los
 * equipos, su estado, la persona y la devolución. IT elige un equipo reservado y lo entrega con
 * POST /api/equipos/{id}/entrega, que lo deja prestado (HU-PRE-02), o presta uno disponible en el mostrador con la
 * persona y la devolución con POST /api/equipos/{id}/prestamo (HU-PRE-03), o apunta la devolución de uno prestado con
 * POST /api/equipos/{id}/devolucion, que lo deja disponible (HU-PRE-04). Si la API falla, enseña su mensaje tal cual,
 * por ejemplo «Solo IT puede hacer esto.», «El equipo no está reservado» o «El equipo no está prestado».
 */
export function Gestion({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [equipoId, setEquipoId] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [entregado, setEntregado] = useState<Equipo | null>(null);
  const [errorEntrega, setErrorEntrega] = useState<string | null>(null);
  const [equipoAPrestar, setEquipoAPrestar] = useState<string | null>(null);
  const [persona, setPersona] = useState("");
  const [devolucion, setDevolucion] = useState("");
  const [prestado, setPrestado] = useState<Equipo | null>(null);
  const [errorPrestamo, setErrorPrestamo] = useState<string | null>(null);
  const [equipoADevolver, setEquipoADevolver] = useState<string | null>(null);
  const [devuelto, setDevuelto] = useState<Equipo | null>(null);
  const [errorDevolucion, setErrorDevolucion] = useState<string | null>(null);

  const cargarEquipos = useCallback(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then(setEquipos)
      .catch((motivo: unknown) => {
        setError(mensaje(motivo));
      });
  }, [sesion]);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then(setVencidos)
      .catch((motivo: unknown) => {
        setError(mensaje(motivo));
      });
  }, [sesion]);

  useEffect(cargarEquipos, [cargarEquipos]);

  const reservados = (equipos ?? []).filter((e) => e.estado === "reservado");
  // Sin elección, el primer equipo reservado.
  const elegido = reservados.some((e) => e.id === equipoId) ? equipoId : (reservados[0]?.id ?? null);
  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible");
  // Sin elección, el primer equipo disponible.
  const elegidoParaPrestar = disponibles.some((e) => e.id === equipoAPrestar) ? equipoAPrestar : (disponibles[0]?.id ?? null);
  const prestados = (equipos ?? []).filter((e) => e.estado === "prestado");
  // Sin elección, el primer equipo prestado.
  const elegidoParaDevolver = prestados.some((e) => e.id === equipoADevolver) ? equipoADevolver : (prestados[0]?.id ?? null);

  const limpiarAvisos = () => {
    setErrorEntrega(null);
    setEntregado(null);
    setErrorPrestamo(null);
    setPrestado(null);
    setErrorDevolucion(null);
    setDevuelto(null);
  };

  const devolver = () => {
    limpiarAvisos();
    if (!elegidoParaDevolver) return;
    setEnviando(true);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(elegidoParaDevolver)}/devolucion`, { metodo: "POST" })
      .then((equipo) => {
        setDevuelto(equipo);
        setEquipoADevolver(null);
        cargarEquipos();
      })
      .catch((motivo: unknown) => {
        setErrorDevolucion(mensaje(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const prestar = () => {
    limpiarAvisos();
    if (!elegidoParaPrestar) return;
    setEnviando(true);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(elegidoParaPrestar)}/prestamo`, {
      metodo: "POST",
      cuerpo: { persona, devolucion },
    })
      .then((equipo) => {
        setPrestado(equipo);
        setEquipoAPrestar(null);
        setPersona("");
        setDevolucion("");
        cargarEquipos();
      })
      .catch((motivo: unknown) => {
        setErrorPrestamo(mensaje(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const entregar = () => {
    limpiarAvisos();
    if (!elegido) return;
    setEnviando(true);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(elegido)}/entrega`, { metodo: "POST" })
      .then((equipo) => {
        setEntregado(equipo);
        setEquipoId(null);
        cargarEquipos();
      })
      .catch((motivo: unknown) => {
        setErrorEntrega(mensaje(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  return (
    <section aria-labelledby="prestamos-gestion">
      <h2 id="prestamos-gestion">Gestión de préstamos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <>
          <h3>Equipos</h3>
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
          <h3>Entregar un equipo reservado</h3>
          <Formulario etiqueta="Entregar un equipo" operacion="prestamos.entregarEquipo" alEnviar={entregar}>
            <Selector
              etiqueta="Equipo reservado"
              nombre="id"
              opciones={reservados.map((e) => ({ id: e.id, texto: `${e.nombre} (${e.persona ?? ""})` }))}
              valor={elegido}
              alCambiar={setEquipoId}
              textoVacio="No hay equipos reservados"
            />
            <Boton variante="primario" enviar desactivado={enviando || !elegido}>
              Entregar
            </Boton>
          </Formulario>
          {errorEntrega && <Aviso tipo="error">{errorEntrega}</Aviso>}
          {entregado && (
            <Aviso tipo="exito">
              «{entregado.nombre}» prestado a {entregado.persona} hasta el {entregado.devolucion}.
            </Aviso>
          )}
          <h3>Prestar en el mostrador</h3>
          <Formulario etiqueta="Prestar en el mostrador" operacion="prestamos.prestarEquipo" alEnviar={prestar}>
            <Selector
              etiqueta="Equipo disponible"
              nombre="id"
              opciones={disponibles.map((e) => ({ id: e.id, texto: e.nombre }))}
              valor={elegidoParaPrestar}
              alCambiar={setEquipoAPrestar}
              textoVacio="No hay equipos disponibles"
            />
            <Campo etiqueta="Persona" nombre="persona" tipo="email" valor={persona} alCambiar={setPersona} />
            <Campo etiqueta="Fecha de devolución" nombre="devolucion" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
            <Boton variante="primario" enviar desactivado={enviando || !elegidoParaPrestar}>
              Prestar
            </Boton>
          </Formulario>
          {errorPrestamo && <Aviso tipo="error">{errorPrestamo}</Aviso>}
          {prestado && (
            <Aviso tipo="exito">
              «{prestado.nombre}» prestado a {prestado.persona} hasta el {prestado.devolucion}.
            </Aviso>
          )}
          <h3>Apuntar una devolución</h3>
          <Formulario etiqueta="Apuntar una devolución" operacion="prestamos.registrarDevolucion" alEnviar={devolver}>
            <Selector
              etiqueta="Equipo prestado"
              nombre="id"
              opciones={prestados.map((e) => ({ id: e.id, texto: `${e.nombre} (${e.persona ?? ""})` }))}
              valor={elegidoParaDevolver}
              alCambiar={setEquipoADevolver}
              textoVacio="No hay equipos prestados"
            />
            <Boton variante="primario" enviar desactivado={enviando || !elegidoParaDevolver}>
              Apuntar la devolución
            </Boton>
          </Formulario>
          {errorDevolucion && <Aviso tipo="error">{errorDevolucion}</Aviso>}
          {devuelto && <Aviso tipo="exito">«{devuelto.nombre}» devuelto: vuelve a estar disponible.</Aviso>}
        </>
      )}
      {vencidos && (
        <>
          <h3>Préstamos vencidos</h3>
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
        </>
      )}
    </section>
  );
}
