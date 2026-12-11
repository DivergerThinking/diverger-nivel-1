import { useEffect, useState } from "react";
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

const COLUMNAS = [
  { id: "nombre", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

/**
 * Mostrador de IT (pantalla prestamos-mostrador): solo IT. Primero GET /api/prestamos/vencidos, que responde 403 a quien
 * no es de IT (HU-ACC-02); después los equipos de GET /api/equipos con su estado, marcando los prestados vencidos.
 * IT entrega un equipo reservado con POST /api/equipos/{id}/entrega (HU-PRE-02) y presta en el mostrador un equipo
 * disponible a una persona con su fecha de devolución con POST /api/equipos/{id}/prestamo (HU-PRE-03) y apunta la
 * devolución de un equipo prestado con POST /api/equipos/{id}/devolucion (HU-PRE-04).
 */
export function Mostrador({ sesion }: { sesion: Sesion }) {
  const [equipos, setEquipos] = useState<Equipo[] | null>(null);
  const [vencidos, setVencidos] = useState<Set<string>>(new Set());
  const [elegido, setElegido] = useState<string | null>(null);
  const [aPrestar, setAPrestar] = useState<string | null>(null);
  const [aDevolver, setADevolver] = useState<string | null>(null);
  const [persona, setPersona] = useState("");
  const [devolucion, setDevolucion] = useState("");
  const [hecho, setHecho] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Vencido[]>(sesion, "/api/prestamos/vencidos")
      .then(async (lista) => {
        const todos = await api<Equipo[]>(sesion, "/api/equipos");
        setVencidos(new Set(lista.map((vencido) => vencido.id)));
        setEquipos(todos);
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      });
  }, [sesion]);

  const reservados = (equipos ?? []).filter((equipo) => equipo.estado === "reservado");
  // Sin elegir, el primero reservado: así siempre hay un equipo en el formulario.
  const equipoId = elegido !== null && reservados.some((equipo) => equipo.id === elegido) ? elegido : (reservados[0]?.id ?? null);
  const disponibles = (equipos ?? []).filter((equipo) => equipo.estado === "disponible");
  const disponibleId = aPrestar !== null && disponibles.some((equipo) => equipo.id === aPrestar) ? aPrestar : (disponibles[0]?.id ?? null);
  const prestados = (equipos ?? []).filter((equipo) => equipo.estado === "prestado");
  const prestadoId = aDevolver !== null && prestados.some((equipo) => equipo.id === aDevolver) ? aDevolver : (prestados[0]?.id ?? null);

  /** Hace una operación sobre un equipo y, si va bien, lo cambia en la tabla y enseña el aviso; si falla, el mensaje de la API. */
  const operar = (operacion: Promise<Equipo>, aviso: (equipo: Equipo) => string, despues: () => void) => {
    setEnviando(true);
    setError(null);
    setHecho(null);
    operacion
      .then((equipo) => {
        setHecho(aviso(equipo));
        setEquipos((lista) => (lista ?? []).map((otro) => (otro.id === equipo.id ? equipo : otro)));
        despues();
      })
      .catch((motivo: unknown) => {
        setError(motivo instanceof Error ? motivo.message : String(motivo));
      })
      .finally(() => {
        setEnviando(false);
      });
  };

  const entregar = () => {
    if (equipoId === null) return;
    operar(
      api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(equipoId)}/entrega`, { metodo: "POST" }),
      (equipo) => `«${equipo.nombre}» entregado a ${equipo.persona ?? ""} hasta el ${equipo.devolucion ?? ""}.`,
      () => {
        setElegido(null);
      },
    );
  };

  const prestar = () => {
    if (disponibleId === null) return;
    operar(
      api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(disponibleId)}/prestamo`, { metodo: "POST", cuerpo: { persona, devolucion } }),
      (equipo) => `«${equipo.nombre}» prestado a ${equipo.persona ?? ""} hasta el ${equipo.devolucion ?? ""}.`,
      () => {
        setAPrestar(null);
        setPersona("");
        setDevolucion("");
        // Un préstamo apuntado con retraso puede estar ya vencido: se vuelven a pedir los vencidos para marcarlo.
        api<Vencido[]>(sesion, "/api/prestamos/vencidos")
          .then((lista) => {
            setVencidos(new Set(lista.map((vencido) => vencido.id)));
          })
          .catch(() => undefined);
      },
    );
  };

  const devolver = () => {
    if (prestadoId === null) return;
    operar(
      api<Equipo>(sesion, `/api/equipos/${encodeURIComponent(prestadoId)}/devolucion`, { metodo: "POST" }),
      (equipo) => `«${equipo.nombre}» devuelto: vuelve a estar disponible.`,
      () => {
        setADevolver(null);
      },
    );
  };

  return (
    <section aria-labelledby="prestamos-mostrador">
      <h2 id="prestamos-mostrador">Mostrador de IT</h2>
      {equipos && (
        <Tabla
          etiqueta="Equipos del mostrador"
          columnas={COLUMNAS}
          filas={equipos.map((equipo) => {
            const vencido = equipo.estado === "prestado" && vencidos.has(equipo.id);
            return {
              id: equipo.id,
              nombre: equipo.nombre,
              estado: (
                <EtiquetaEstado
                  texto={vencido ? "prestado (vencido)" : equipo.estado}
                  tono={vencido ? "error" : equipo.estado === "disponible" ? "exito" : "neutro"}
                />
              ),
              persona: equipo.persona ?? "",
              devolucion: equipo.devolucion ?? "",
            };
          })}
          vacia="No hay equipos dados de alta."
        />
      )}
      {reservados.length > 0 && (
        <Formulario etiqueta="Entregar un equipo reservado" alEnviar={entregar}>
          <Selector
            etiqueta="Equipo reservado"
            opciones={reservados.map((equipo) => ({ id: equipo.id, texto: `${equipo.nombre} (${equipo.persona ?? ""})` }))}
            valor={equipoId}
            alCambiar={setElegido}
          />
          <Boton variante="primario" enviar desactivado={enviando}>
            Entregar
          </Boton>
        </Formulario>
      )}
      {disponibles.length > 0 && (
        <Formulario etiqueta="Prestar un equipo en el mostrador" alEnviar={prestar}>
          <Selector
            etiqueta="Equipo disponible"
            opciones={disponibles.map((equipo) => ({ id: equipo.id, texto: equipo.nombre }))}
            valor={disponibleId}
            alCambiar={setAPrestar}
          />
          <Campo etiqueta="Persona" tipo="email" valor={persona} alCambiar={setPersona} obligatorio />
          <Campo etiqueta="Fecha de devolución" tipo="date" valor={devolucion} alCambiar={setDevolucion} obligatorio />
          <Boton variante="primario" enviar desactivado={enviando}>
            Prestar
          </Boton>
        </Formulario>
      )}
      {prestados.length > 0 && (
        <Formulario etiqueta="Apuntar la devolución de un equipo prestado" alEnviar={devolver}>
          <Selector
            etiqueta="Equipo prestado"
            opciones={prestados.map((equipo) => ({ id: equipo.id, texto: `${equipo.nombre} (${equipo.persona ?? ""})` }))}
            valor={prestadoId}
            alCambiar={setADevolver}
          />
          <Boton variante="primario" enviar desactivado={enviando}>
            Apuntar la devolución
          </Boton>
        </Formulario>
      )}
      {hecho && <Aviso tipo="exito">{hecho}</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}
