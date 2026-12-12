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

const COLUMNAS_EQUIPOS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

const COLUMNAS_VENCIDOS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

const mensajeDe = (motivo: unknown): string => (motivo instanceof Error ? motivo.message : String(motivo));

/** Mostrador de IT (spec/contextos/prestamos/pantallas.md, «prestamos-mostrador»): solo IT. Al abrirse lee
 * GET /api/prestamos/vencidos, que solo responde a las cuentas de CORREOS_IT (HU-ACC-02): enseña los vencidos o, si la
 * API lo rechaza, su mensaje tal cual. Enseña los equipos con GET /api/equipos y entrega uno reservado con
 * POST /api/equipos/{id}/entrega (HU-PRE-02), y presta uno disponible escribiendo la persona y la devolución con
 * POST /api/equipos/{id}/prestamo (HU-PRE-03), y apunta la devolución de uno prestado con
 * POST /api/equipos/{id}/devolucion (HU-PRE-04). Si la API falla, enseña su mensaje tal cual. */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [errorDeAcceso, setErrorDeAcceso] = useState<string | null>(null);
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [errorDeEquipos, setErrorDeEquipos] = useState<string | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [errorAlEntregar, setErrorAlEntregar] = useState<string | null>(null);
  const [entregado, setEntregado] = useState<Equipo | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [idParaPrestar, setIdParaPrestar] = useState<string | null>(null);
  const [persona, setPersona] = useState("");
  const [devolucion, setDevolucion] = useState("");
  const [errorAlPrestar, setErrorAlPrestar] = useState<string | null>(null);
  const [prestado, setPrestado] = useState<Equipo | null>(null);
  const [prestando, setPrestando] = useState(false);
  const [idParaDevolver, setIdParaDevolver] = useState<string | null>(null);
  const [errorAlDevolver, setErrorAlDevolver] = useState<string | null>(null);
  const [devuelto, setDevuelto] = useState<Equipo | null>(null);
  const [devolviendo, setDevolviendo] = useState(false);

  const cargarEquipos = useCallback(() => {
    api<Equipo[]>(sesion, "/api/equipos")
      .then((lista) => {
        setEquipos(lista);
      })
      .catch((motivo: unknown) => {
        setErrorDeEquipos(mensajeDe(motivo));
      });
  }, [sesion]);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then((lista) => {
        setVencidos(lista);
      })
      .catch((motivo: unknown) => {
        setErrorDeAcceso(mensajeDe(motivo));
      });
    cargarEquipos();
  }, [sesion, cargarEquipos]);

  const reservados = (equipos ?? []).filter((e) => e.estado === "reservado");
  // El equipo elegido, o el primero reservado si aún no se ha elegido ninguno o el elegido ya no está reservado.
  const elegido = reservados.some((e) => e.id === id) ? id : (reservados[0]?.id ?? null);

  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible");
  // Igual para prestar: el elegido si sigue disponible o, si no, el primero disponible.
  const elegidoParaPrestar = disponibles.some((e) => e.id === idParaPrestar) ? idParaPrestar : (disponibles[0]?.id ?? null);

  const prestados = (equipos ?? []).filter((e) => e.estado === "prestado");
  // Igual para devolver: el elegido si sigue prestado o, si no, el primero prestado.
  const elegidoParaDevolver = prestados.some((e) => e.id === idParaDevolver) ? idParaDevolver : (prestados[0]?.id ?? null);

  const devolver = () => {
    if (!elegidoParaDevolver) return;
    setDevolviendo(true);
    setErrorAlDevolver(null);
    setDevuelto(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(elegidoParaDevolver)}/devolucion`, { metodo: "POST" })
      .then((equipo) => {
        setDevuelto(equipo);
        cargarEquipos();
      })
      .catch((motivo: unknown) => {
        setErrorAlDevolver(mensajeDe(motivo));
      })
      .finally(() => {
        setDevolviendo(false);
      });
  };

  const prestar = () => {
    if (!elegidoParaPrestar) return;
    setPrestando(true);
    setErrorAlPrestar(null);
    setPrestado(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(elegidoParaPrestar)}/prestamo`, { metodo: "POST", cuerpo: { persona, devolucion } })
      .then((equipo) => {
        setPrestado(equipo);
        setPersona("");
        setDevolucion("");
        cargarEquipos();
      })
      .catch((motivo: unknown) => {
        setErrorAlPrestar(mensajeDe(motivo));
      })
      .finally(() => {
        setPrestando(false);
      });
  };

  const entregar = () => {
    if (!elegido) return;
    setEnviando(true);
    setErrorAlEntregar(null);
    setEntregado(null);
    api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(elegido)}/entrega`, { metodo: "POST" })
      .then((equipo) => {
        setEntregado(equipo);
        cargarEquipos();
      })
      .catch((motivo: unknown) => {
        setErrorAlEntregar(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  return (
    <section aria-labelledby="prestamos-mostrador">
      <h2 id="prestamos-mostrador">Mostrador de IT</h2>
      {errorDeAcceso && <Aviso tipo="error">{errorDeAcceso}</Aviso>}
      {errorDeEquipos && <Aviso tipo="error">{errorDeEquipos}</Aviso>}
      {equipos && (
        <>
          <h3>Equipos</h3>
          <Tabla
            etiqueta="Equipos del mostrador"
            operacion="prestamos.listarEquipos"
            columnas={COLUMNAS_EQUIPOS}
            filas={equipos.map((e) => ({
              id: e.id,
              nombre: e.nombre,
              estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
              persona: e.persona ?? "",
              devolucion: e.devolucion ?? "",
            }))}
            vacia="No hay equipos dados de alta."
          />
          <h3>Entregar un equipo reservado</h3>
          <Formulario etiqueta="Entregar un equipo" operacion="prestamos.entregarEquipo" alEnviar={entregar}>
            <Selector
              etiqueta="Equipo reservado"
              nombre="id"
              opciones={reservados.map((e) => ({ id: e.id, texto: `${e.nombre} (${e.persona ?? ""})` }))}
              valor={elegido}
              alCambiar={setId}
              textoVacio="No hay equipos reservados"
            />
            <Boton variante="primario" enviar desactivado={enviando || !elegido}>
              Entregar
            </Boton>
          </Formulario>
          {errorAlEntregar && <Aviso tipo="error">{errorAlEntregar}</Aviso>}
          {entregado && (
            <Aviso tipo="exito">
              {`${entregado.nombre} prestado a ${entregado.persona ?? ""} hasta el ${entregado.devolucion ?? ""}.`}
            </Aviso>
          )}
          <h3>Prestar un equipo disponible</h3>
          <Formulario etiqueta="Prestar un equipo" operacion="prestamos.prestarEquipo" alEnviar={prestar}>
            <Selector
              etiqueta="Equipo disponible"
              nombre="id"
              opciones={disponibles.map((e) => ({ id: e.id, texto: e.nombre }))}
              valor={elegidoParaPrestar}
              alCambiar={setIdParaPrestar}
              textoVacio="No hay equipos disponibles"
            />
            <Campo etiqueta="Persona" nombre="persona" tipo="email" valor={persona} alCambiar={setPersona} />
            <Campo etiqueta="Fecha de devolución" nombre="devolucion" tipo="date" valor={devolucion} alCambiar={setDevolucion} />
            <Boton variante="primario" enviar desactivado={prestando || !elegidoParaPrestar}>
              Prestar
            </Boton>
          </Formulario>
          {errorAlPrestar && <Aviso tipo="error">{errorAlPrestar}</Aviso>}
          {prestado && (
            <Aviso tipo="exito">{`${prestado.nombre} prestado a ${prestado.persona ?? ""} hasta el ${prestado.devolucion ?? ""}.`}</Aviso>
          )}
          <h3>Apuntar la devolución de un equipo prestado</h3>
          <Formulario etiqueta="Apuntar una devolución" operacion="prestamos.registrarDevolucion" alEnviar={devolver}>
            <Selector
              etiqueta="Equipo prestado"
              nombre="id"
              opciones={prestados.map((e) => ({ id: e.id, texto: `${e.nombre} (${e.persona ?? ""})` }))}
              valor={elegidoParaDevolver}
              alCambiar={setIdParaDevolver}
              textoVacio="No hay equipos prestados"
            />
            <Boton variante="primario" enviar desactivado={devolviendo || !elegidoParaDevolver}>
              Apuntar devolución
            </Boton>
          </Formulario>
          {errorAlDevolver && <Aviso tipo="error">{errorAlDevolver}</Aviso>}
          {devuelto && <Aviso tipo="exito">{`${devuelto.nombre} devuelto: vuelve a estar ${devuelto.estado}.`}</Aviso>}
        </>
      )}
      {vencidos && (
        <>
          <h3>Préstamos vencidos</h3>
          <Tabla
            etiqueta="Préstamos vencidos"
            operacion="prestamos.listarVencidos"
            columnas={COLUMNAS_VENCIDOS}
            filas={vencidos.map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }))}
            vacia="No hay préstamos vencidos."
          />
        </>
      )}
    </section>
  );
}
