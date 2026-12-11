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

const COLUMNAS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

/**
 * Gestión de préstamos (HU-ACC-02, HU-IT-02, HU-IT-03): solo para IT, que ve los equipos con GET /api/equipos, entrega
 * uno reservado con POST /api/equipos/{id}/entrega y presta uno disponible en el mostrador, indicando la persona y la
 * fecha de devolución, con POST /api/equipos/{id}/prestamo, y apunta la devolución de uno prestado con
 * POST /api/equipos/{id}/devolucion (HU-IT-04). Quién la ve lo decide GET /api/prestamos/vencidos en
 * index.tsx; la API sigue respondiendo 403 a quien no es de IT.
 */
export function Gestion({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [elegidoPrestamo, setElegidoPrestamo] = useState<string | null>(null);
  const [elegidoDevolucion, setElegidoDevolucion] = useState<string | null>(null);
  const [persona, setPersona] = useState("");
  const [devolucion, setDevolucion] = useState("");
  const [hecho, setHecho] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vigente = true;
    api<Equipo[]>(sesion, "/api/equipos")
      .then((lista) => {
        if (vigente) setEquipos(lista);
      })
      .catch((motivo: unknown) => {
        if (vigente) setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
    return () => {
      vigente = false;
    };
  }, [sesion]);

  const reservados = (equipos ?? []).filter((e) => e.estado === "reservado");
  // El equipo que se entrega: el elegido si sigue reservado; si no, el primero reservado.
  const equipoEntregado = reservados.find((e) => e.id === elegido) ?? reservados[0];
  const disponibles = (equipos ?? []).filter((e) => e.estado === "disponible");
  // El equipo que se presta: el elegido si sigue disponible; si no, el primero disponible.
  const equipoPrestado = disponibles.find((e) => e.id === elegidoPrestamo) ?? disponibles[0];
  const prestados = (equipos ?? []).filter((e) => e.estado === "prestado");
  // El equipo que se devuelve: el elegido si sigue prestado; si no, el primero prestado.
  const equipoDevuelto = prestados.find((e) => e.id === elegidoDevolucion) ?? prestados[0];

  /** Llama a la operación y, si sale bien, enseña el equipo con su nuevo estado y el aviso que corresponde. */
  const enviar = (llamada: Promise<Equipo>, aviso: (equipo: Equipo) => string, alAcabar?: () => void) => {
    setEnviando(true);
    setError(null);
    setHecho(null);
    llamada
      .then((equipo) => {
        setHecho(aviso(equipo));
        setEquipos((lista) => (lista ?? []).map((e) => (e.id === equipo.id ? equipo : e)));
        alAcabar?.();
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const entregar = () => {
    if (!equipoEntregado) return;
    enviar(
      api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(equipoEntregado.id)}/entrega`, { metodo: "POST" }),
      (e) => `Equipo «${e.nombre}» entregado a ${e.persona ?? ""} con devolución ${e.devolucion ?? ""}.`,
    );
  };

  const prestar = () => {
    if (!equipoPrestado) return;
    enviar(
      api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(equipoPrestado.id)}/prestamo`, { metodo: "POST", cuerpo: { persona, devolucion } }),
      (e) => `Equipo «${e.nombre}» prestado a ${e.persona ?? ""} con devolución ${e.devolucion ?? ""}.`,
      () => {
        setPersona("");
        setDevolucion("");
      },
    );
  };

  const devolver = () => {
    if (!equipoDevuelto) return;
    enviar(
      api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(equipoDevuelto.id)}/devolucion`, { metodo: "POST" }),
      (e) => `Equipo «${e.nombre}» devuelto: vuelve a estar disponible.`,
    );
  };

  const filas =(equipos ?? []).map((e) => ({
    id: e.id,
    nombre: e.nombre,
    estado: <EtiquetaEstado texto={e.estado} tono={e.estado === "disponible" ? "exito" : "neutro"} />,
    persona: e.persona ?? "",
    devolucion: e.devolucion ?? "",
  }));

  return (
    <section aria-labelledby="prestamos-gestion">
      <h2 id="prestamos-gestion">Gestión de préstamos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {hecho && <Aviso tipo="exito">{hecho}</Aviso>}
      {equipos && <Tabla etiqueta="Gestión de préstamos" columnas={COLUMNAS} filas={filas} vacia="No hay equipos dados de alta." />}
      {equipos &&
        (equipoEntregado ? (
          <Formulario etiqueta="Entregar un equipo reservado" alEnviar={entregar}>
            <Selector
              etiqueta="Equipo reservado"
              opciones={reservados.map((e) => ({ id: e.id, texto: `${e.nombre} · ${e.persona ?? ""}` }))}
              valor={equipoEntregado.id}
              alCambiar={setElegido}
            />
            <Boton variante="primario" enviar desactivado={enviando}>Entregar</Boton>
          </Formulario>
        ) : (
          <ListaVacia mensaje="No hay equipos reservados para entregar." />
        ))}
      {equipos &&
        (equipoPrestado ? (
          <Formulario etiqueta="Prestar un equipo en el mostrador" alEnviar={prestar}>
            <Selector
              etiqueta="Equipo disponible"
              opciones={disponibles.map((e) => ({ id: e.id, texto: e.nombre }))}
              valor={equipoPrestado.id}
              alCambiar={setElegidoPrestamo}
            />
            <Campo etiqueta="Persona" tipo="email" valor={persona} alCambiar={setPersona} descripcion="El correo de quien se lleva el equipo." />
            <Campo
              etiqueta="Fecha de devolución"
              tipo="date"
              valor={devolucion}
              alCambiar={setDevolucion}
              descripcion="Puede ser anterior a hoy si apuntas el préstamo con retraso."
            />
            <Boton variante="primario" enviar desactivado={enviando}>Prestar</Boton>
          </Formulario>
        ) : (
          <ListaVacia mensaje="No hay equipos disponibles para prestar." />
        ))}
      {equipos &&
        (equipoDevuelto ? (
          <Formulario etiqueta="Apuntar la devolución de un equipo" alEnviar={devolver}>
            <Selector
              etiqueta="Equipo prestado"
              opciones={prestados.map((e) => ({ id: e.id, texto: `${e.nombre} · ${e.persona ?? ""}` }))}
              valor={equipoDevuelto.id}
              alCambiar={setElegidoDevolucion}
            />
            <Boton variante="primario" enviar desactivado={enviando}>Apuntar la devolución</Boton>
          </Formulario>
        ) : (
          <ListaVacia mensaje="No hay equipos prestados para devolver." />
        ))}
    </section>
  );
}
