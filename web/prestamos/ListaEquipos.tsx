import { useCallback, useEffect, useState } from "react";
import { api, type Sesion } from "../pantallas.js";
import { Aviso, EtiquetaEstado, Tabla, type Fila } from "../kit/index.js";
import { DevolverEquipo } from "./DevolverEquipo.js";
import { EntregarEquipo } from "./EntregarEquipo.js";
import { PedirEquipo } from "./PedirEquipo.js";
import { PrestarEquipo } from "./PrestarEquipo.js";

interface EquipoDeLaLista {
  id: string;
  nombre: string;
  estado: "disponible" | "reservado" | "prestado";
  persona?: string;
  devolucion?: string;
}

const ETIQUETA: Record<EquipoDeLaLista["estado"], { texto: string; tono: "exito" | "neutro" | "error" }> = {
  disponible: { texto: "Disponible", tono: "exito" },
  reservado: { texto: "Reservado", tono: "neutro" },
  prestado: { texto: "Prestado", tono: "error" },
};

const COLUMNAS = [
  { id: "equipo", titulo: "Equipo" },
  { id: "estado", titulo: "Estado" },
  { id: "persona", titulo: "Persona" },
  { id: "devolucion", titulo: "Devolución" },
];

function filaDe(equipo: EquipoDeLaLista): Fila {
  const etiqueta = ETIQUETA[equipo.estado];
  return {
    id: equipo.id,
    equipo: equipo.nombre,
    estado: <EtiquetaEstado texto={etiqueta.texto} tono={etiqueta.tono} />,
    persona: equipo.persona ?? "",
    devolucion: equipo.devolucion ?? "",
  };
}

/**
 * Enseña los equipos con GET /api/equipos: su estado y, si están reservados o prestados, la persona y la fecha de
 * devolución. Con `conPedir`, debajo enseña el formulario para pedir uno de los disponibles (HU-SOL-01); con `conPrestar`, el
 * de prestar uno de los disponibles en el mostrador (HU-MOS-01); con `conEntregar`, el de entregar uno de los reservados
 * (HU-SOL-03); con `conDevolver`, el de apuntar la devolución de uno de los prestados (HU-MOS-02). Si la API falla, enseña su
 * mensaje tal cual con el Aviso del sistema de diseño (web/kit/, ADR 0058 del harness).
 */
export function ListaEquipos({
  sesion,
  conPedir = false,
  conPrestar = false,
  conEntregar = false,
  conDevolver = false,
}: {
  sesion: Sesion;
  conPedir?: boolean;
  conPrestar?: boolean;
  conEntregar?: boolean;
  conDevolver?: boolean;
}) {
  const [equipos, setEquipos] = useState<EquipoDeLaLista[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(() => {
    api<EquipoDeLaLista[]>(sesion, "/api/equipos").then(setEquipos, (motivo: unknown) => {
      setError(motivo instanceof Error ? motivo.message : String(motivo));
    });
  }, [sesion]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return (
    <section aria-labelledby="prestamos-equipos">
      <h2 id="prestamos-equipos">Equipos</h2>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {equipos && (
        <Tabla
          etiqueta="Equipos de la oficina"
          columnas={COLUMNAS}
          filas={equipos.map(filaDe)}
          vacia="No hay equipos dados de alta."
        />
      )}
      {conPedir && equipos && (
        <PedirEquipo
          sesion={sesion}
          disponibles={equipos.filter((equipo) => equipo.estado === "disponible")}
          alPedir={cargar}
        />
      )}
      {conPrestar && equipos && (
        <PrestarEquipo
          sesion={sesion}
          disponibles={equipos.filter((equipo) => equipo.estado === "disponible")}
          alPrestar={cargar}
        />
      )}
      {conEntregar && equipos && (
        <EntregarEquipo
          sesion={sesion}
          reservados={equipos.filter((equipo) => equipo.estado === "reservado")}
          alEntregar={cargar}
        />
      )}
      {conDevolver && equipos && (
        <DevolverEquipo
          sesion={sesion}
          prestados={equipos.filter((equipo) => equipo.estado === "prestado")}
          alDevolver={cargar}
        />
      )}
    </section>
  );
}
