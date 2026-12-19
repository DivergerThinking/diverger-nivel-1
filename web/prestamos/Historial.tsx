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

interface EntradaHistorial {
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

const mensaje = (motivo: unknown) => (motivo instanceof Error ? motivo.message : String(motivo));

/**
 * Historial de un equipo (prestamos-historial, HU-CON-02): solo IT. Enseña los equipos de GET /api/equipos y los préstamos
 * vencidos de GET /api/prestamos/vencidos, que solo puede leer IT. El técnico elige un equipo y consulta su historial
 * (GET /api/equipos/{id}/historial): sus préstamos del más reciente al más antiguo, como los da la API, con la persona, la
 * fecha de devolución y el estado. Si la API falla, su mensaje tal cual, como el 404 «No existe el equipo» o el 403
 * «Solo IT puede hacer esto.».
 */
export function Historial({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [vencidos, setVencidos] = useState<Vencido[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [consultando, setConsultando] = useState(false);
  const [errorHistorial, setErrorHistorial] = useState<string | null>(null);
  const [historial, setHistorial] = useState<{ nombre: string; entradas: EntradaHistorial[] } | null>(null);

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

  const lista = equipos ?? [];
  const id = lista.some((e) => e.id === elegido) ? elegido : (lista[0]?.id ?? null);

  function consultar() {
    if (!id) return;
    const nombre = lista.find((e) => e.id === id)?.nombre ?? "";
    setConsultando(true);
    setErrorHistorial(null);
    setHistorial(null);
    api<EntradaHistorial[]>(sesion, `/api/equipos/${encodeURIComponent(id)}/historial`)
      .then((entradas) => {
        setHistorial({ nombre, entradas });
      })
      .catch((motivo: unknown) => {
        setErrorHistorial(mensaje(motivo));
      })
      .finally(() => {
        setConsultando(false);
      });
  }

  return (
    <section aria-labelledby="prestamos-historial">
      <h2 id="prestamos-historial">Historial de un equipo</h2>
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
      {equipos && equipos.length > 0 && (
        <Formulario etiqueta="Consultar el historial" alEnviar={consultar}>
          <Selector
            etiqueta="Equipo"
            nombre="id"
            opciones={equipos.map((e) => ({ id: e.id, texto: e.nombre }))}
            valor={id}
            alCambiar={setElegido}
          />
          <Boton variante="primario" enviar desactivado={consultando}>
            Consultar
          </Boton>
        </Formulario>
      )}
      {errorHistorial && <Aviso tipo="error">{errorHistorial}</Aviso>}
      {historial && (
        <Tabla
          etiqueta={`Historial de «${historial.nombre}»`}
          operacion="prestamos.obtenerHistorial"
          columnas={[
            { id: "persona", titulo: "Persona" },
            { id: "devolucion", titulo: "Devolución" },
            { id: "estado", titulo: "Estado" },
          ]}
          filas={historial.entradas.map((h, i) => ({
            id: String(i),
            persona: h.persona,
            devolucion: h.devolucion,
            estado: <EtiquetaEstado texto={h.estado} tono={h.estado === "devuelto" ? "exito" : "neutro"} />,
          }))}
          vacia="Este equipo no se ha prestado nunca."
        />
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
