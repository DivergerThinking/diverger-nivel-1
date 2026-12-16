import { useCallback, useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Campo, Formulario, Selector, Tabla, type Fila } from "../kit/index.js";
import type { Equipo } from "./Equipos.js";

const COLUMNAS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

/** Un préstamo vencido como lo da GET /api/prestamos/vencidos. */
interface PrestamoVencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

const COLUMNAS_VENCIDOS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

const mensajeDe =(motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Pantalla «prestamos-mostrador» (spec/contextos/prestamos/pantallas.md), solo para IT: todos los equipos con su
 * estado, de prestamos.listarEquipos, el formulario para entregar uno reservado con prestamos.entregarEquipo, el de
 * prestar uno disponible a una persona con prestamos.prestarEquipo, el de apuntar la devolución de uno prestado con
 * prestamos.devolverEquipo y los préstamos vencidos, de prestamos.listarVencidos.
 * Después de cada acción la tabla y los formularios se actualizan. Si la API falla, enseña su mensaje tal cual.
 */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aEntregar, setAEntregar] = useState<string | null>(null);
  const [entregado, setEntregado] = useState<Equipo | null>(null);
  const [errorEntrega, setErrorEntrega] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const [aPrestar, setAPrestar] = useState<string | null>(null);
  const [persona, setPersona] = useState("");
  const [devolucion, setDevolucion] = useState("");
  const [prestado, setPrestado] = useState<Equipo | null>(null);
  const [errorPrestamo, setErrorPrestamo] = useState<string | null>(null);
  const [prestando, setPrestando] = useState(false);

  const [aDevolver, setADevolver] = useState<string | null>(null);
  const [devuelto, setDevuelto] = useState<Equipo | null>(null);
  const [errorDevolucion, setErrorDevolucion] = useState<string | null>(null);
  const [devolviendo, setDevolviendo] = useState(false);

  const [vencidos, setVencidos] = useState<PrestamoVencido[] | null>(null);
  const [errorVencidos, setErrorVencidos] = useState<string | null>(null);

  const cargar = useCallback(
    () =>
      Promise.all([
        api<Equipo[]>(sesion, "/api/equipos")
          .then((lista) => {
            setEquipos(lista);
            setError(null);
          })
          .catch((motivo: unknown) => {
            setError(mensajeDe(motivo));
          }),
        api<PrestamoVencido[]>(sesion, "/api/prestamos/vencidos")
          .then((lista) => {
            setVencidos(lista);
            setErrorVencidos(null);
          })
          .catch((motivo: unknown) => {
            setErrorVencidos(mensajeDe(motivo));
          }),
      ]),
    [sesion],
  );

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const entregar = () => {
    setEntregado(null);
    if (!aEntregar) {
      setErrorEntrega("Elige el equipo reservado que vas a entregar.");
      return;
    }
    setEnviando(true);
    setErrorEntrega(null);
    void api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(aEntregar)}/entrega`, { metodo: "POST" })
      .then((equipo) => {
        setEntregado(equipo);
        setAEntregar(null);
      })
      .catch((motivo: unknown) => {
        setErrorEntrega(mensajeDe(motivo));
      })
      .finally(() => {
        setEnviando(false);
        // La tabla y el formulario se actualizan siempre: si otra persona de IT se ha adelantado, se ve.
        void cargar();
      });
  };

  const prestar = () => {
    setPrestado(null);
    if (!aPrestar) {
      setErrorPrestamo("Elige el equipo disponible que vas a prestar.");
      return;
    }
    setPrestando(true);
    setErrorPrestamo(null);
    // La persona y la fecha van como las escribe IT: si faltan o no valen, lo dice la API con su mensaje.
    void api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(aPrestar)}/prestamo`, { metodo: "POST", cuerpo: { persona, devolucion } })
      .then((equipo) => {
        setPrestado(equipo);
        setAPrestar(null);
        setPersona("");
        setDevolucion("");
      })
      .catch((motivo: unknown) => {
        setErrorPrestamo(mensajeDe(motivo));
      })
      .finally(() => {
        setPrestando(false);
        // La tabla y los formularios se actualizan siempre: si alguien lo ha pedido antes, se ve.
        void cargar();
      });
  };

  const devolver = () => {
    setDevuelto(null);
    if (!aDevolver) {
      setErrorDevolucion("Elige el equipo prestado que te han devuelto.");
      return;
    }
    setDevolviendo(true);
    setErrorDevolucion(null);
    void api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(aDevolver)}/devolucion`, { metodo: "POST" })
      .then((equipo) => {
        setDevuelto(equipo);
        setADevolver(null);
      })
      .catch((motivo: unknown) => {
        setErrorDevolucion(mensajeDe(motivo));
      })
      .finally(() => {
        setDevolviendo(false);
        // La tabla y los formularios se actualizan siempre: el equipo devuelto pasa a poder prestarse.
        void cargar();
      });
  };

  const filas: Fila[] =(equipos ?? []).map((e) => ({
    id: e.id,
    nombre: e.nombre,
    estado: e.estado,
    persona: e.persona ?? "",
    devolucion: e.devolucion ?? "",
  }));
  const reservados = (equipos ?? [])
    .filter((e) => e.estado === "reservado")
    .map((e) => ({ id: e.id, texto: `${e.nombre} (${e.persona ?? ""})` }));
  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible").map((e) => ({ id: e.id, texto: e.nombre }));
  const prestados = (equipos ?? [])
    .filter((e) => e.estado === "prestado")
    .map((e) => ({ id: e.id, texto: `${e.nombre} (${e.persona ?? ""})` }));

  return (
    <section aria-labelledby="prestamos-mostrador">
      <h2 id="prestamos-mostrador">Mostrador</h2>
      {equipos && <Tabla etiqueta="Equipos" operacion="prestamos.listarEquipos" columnas={COLUMNAS} filas={filas} vacia="No hay equipos dados de alta." />}
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Formulario etiqueta="Entregar un equipo" operacion="prestamos.entregarEquipo" alEnviar={entregar}>
        <Selector etiqueta="Equipo reservado" nombre="id" opciones={reservados} valor={aEntregar} alCambiar={setAEntregar} textoVacio="Elige un equipo reservado" />
        <Boton variante="primario" enviar desactivado={enviando}>
          Entregar
        </Boton>
      </Formulario>
      {entregado && (
        <Aviso tipo="exito">
          «{entregado.nombre}» queda prestado a {entregado.persona} hasta el {entregado.devolucion}.
        </Aviso>
      )}
      {errorEntrega && <Aviso tipo="error">{errorEntrega}</Aviso>}
      <Formulario etiqueta="Prestar un equipo" operacion="prestamos.prestarEquipo" alEnviar={prestar}>
        <Selector etiqueta="Equipo disponible" nombre="id" opciones={disponibles} valor={aPrestar} alCambiar={setAPrestar} textoVacio="Elige un equipo disponible" />
        <Campo etiqueta="Persona" nombre="persona" tipo="email" valor={persona} alCambiar={setPersona} descripcion="El correo de quien se lleva el equipo." />
        <Campo etiqueta="Fecha de devolución" nombre="devolucion" tipo="date" valor={devolucion} alCambiar={setDevolucion} descripcion="Puede ser anterior a hoy." />
        <Boton variante="primario" enviar desactivado={prestando}>
          Prestar
        </Boton>
      </Formulario>
      {prestado && (
        <Aviso tipo="exito">
          «{prestado.nombre}» queda prestado a {prestado.persona} hasta el {prestado.devolucion}.
        </Aviso>
      )}
      {errorPrestamo && <Aviso tipo="error">{errorPrestamo}</Aviso>}
      <Formulario etiqueta="Apuntar una devolución" operacion="prestamos.devolverEquipo" alEnviar={devolver}>
        <Selector etiqueta="Equipo prestado" nombre="id" opciones={prestados} valor={aDevolver} alCambiar={setADevolver} textoVacio="Elige un equipo prestado" />
        <Boton variante="primario" enviar desactivado={devolviendo}>
          Apuntar la devolución
        </Boton>
      </Formulario>
      {devuelto && <Aviso tipo="exito">«{devuelto.nombre}» vuelve a estar disponible.</Aviso>}
      {errorDevolucion && <Aviso tipo="error">{errorDevolucion}</Aviso>}
      {vencidos && (
        <Tabla
          etiqueta="Préstamos vencidos"
          operacion="prestamos.listarVencidos"
          columnas={COLUMNAS_VENCIDOS}
          filas={vencidos.map((v) => ({ id: v.id, nombre: v.nombre, persona: v.persona, devolucion: v.devolucion }))}
          vacia="No hay préstamos vencidos."
        />
      )}
      {errorVencidos && <Aviso tipo="error">{errorVencidos}</Aviso>}
    </section>
  );
}
