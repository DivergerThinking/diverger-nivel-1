import { useCallback, useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, Boton, Formulario, Selector, Tabla, type Fila } from "../kit/index.js";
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
 * estado, de prestamos.listarEquipos, el formulario para entregar uno reservado con prestamos.entregarEquipo y los
 * préstamos vencidos, de prestamos.listarVencidos.
 * Después de cada entrega la tabla y el formulario se actualizan. Si la API falla, enseña su mensaje tal cual.
 */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aEntregar, setAEntregar] = useState<string | null>(null);
  const [entregado, setEntregado] = useState<Equipo | null>(null);
  const [errorEntrega, setErrorEntrega] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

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

  const filas: Fila[] = (equipos ?? []).map((e) => ({
    id: e.id,
    nombre: e.nombre,
    estado: e.estado,
    persona: e.persona ?? "",
    devolucion: e.devolucion ?? "",
  }));
  const reservados = (equipos ?? [])
    .filter((e) => e.estado === "reservado")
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
