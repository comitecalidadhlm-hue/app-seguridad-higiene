"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Visita = {
  id: string;
  tecnico_id: string | null;
  fecha_programada: string | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  motivo: string | null;
  observaciones: string | null;
  cerrada: boolean | null;
};

type Establecimiento = {
  id: string;
  nombre: string;
};

type Tecnico = {
  id: string;
  nombre: string;
  apellido: string | null;
};

export default function VisitasPage() {
  const params = useParams();

  const clientId = params.id as string;
  const establecimientoId = params.establecimientoId as string;

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [visitas, setVisitas] = useState<Visita[]>([]);
  const [tecnicos, setTecnicos] = useState<Record<string, Tecnico>>({});

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function cargarDatos() {
      setCargando(true);
      setError("");

      const supabase = createClient();

      /*
       * ESTABLECIMIENTO
       */

      const {
        data: establecimientoData,
        error: establecimientoError,
      } = await supabase
        .from("establishments")
        .select("id, nombre")
        .eq("id", establecimientoId)
        .eq("client_id", clientId)
        .single();

      if (establecimientoError) {
        console.error(
          "Error al cargar establecimiento:",
          establecimientoError
        );

        setError(
          `Error al cargar el establecimiento: ${establecimientoError.message}`
        );

        setCargando(false);
        return;
      }

      setEstablecimiento(establecimientoData);

      /*
       * VISITAS
       */

      const {
        data: visitasData,
        error: visitasError,
      } = await supabase
        .from("visits")
        .select(`
          id,
          tecnico_id,
          fecha_programada,
          fecha_inicio,
          fecha_fin,
          motivo,
          observaciones,
          cerrada
        `)
        .eq("client_id", clientId)
        .eq("establishment_id", establecimientoId)
        .order("fecha_programada", {
          ascending: false,
          nullsFirst: false,
        });

      if (visitasError) {
        console.error(
          "Error al cargar visitas:",
          visitasError
        );

        setError(
          `Error al cargar las visitas: ${visitasError.message}`
        );

        setCargando(false);
        return;
      }

      const listaVisitas = visitasData ?? [];

      setVisitas(listaVisitas);

      /*
       * TÉCNICOS
       */

      const idsTecnicos = Array.from(
        new Set(
          listaVisitas
            .map((visita) => visita.tecnico_id)
            .filter(
              (id): id is string =>
                Boolean(id)
            )
        )
      );

      if (idsTecnicos.length > 0) {
        const {
          data: tecnicosData,
          error: tecnicosError,
        } = await supabase
          .from("profiles")
          .select("id, nombre, apellido")
          .in("id", idsTecnicos);

        if (tecnicosError) {
          console.error(
            "Error al cargar técnicos:",
            tecnicosError
          );
        } else {
          const mapaTecnicos: Record<string, Tecnico> = {};

          for (const tecnico of tecnicosData ?? []) {
            mapaTecnicos[tecnico.id] = tecnico;
          }

          setTecnicos(mapaTecnicos);
        }
      }

      setCargando(false);
    }

    if (clientId && establecimientoId) {
      cargarDatos();
    }
  }, [clientId, establecimientoId]);

  function formatearFecha(fecha: string | null) {
    if (!fecha) {
      return "-";
    }

    const fechaConvertida = new Date(fecha);

    if (Number.isNaN(fechaConvertida.getTime())) {
      return fecha;
    }

    return fechaConvertida.toLocaleString("es-AR", {
      dateStyle: "short",
      timeStyle: "short",
    });
  }

  function obtenerEstado(visita: Visita) {
    if (visita.cerrada || visita.fecha_fin) {
      return "Finalizada";
    }

    if (visita.fecha_inicio) {
      return "En curso";
    }

    return "Pendiente";
  }

  function obtenerTecnico(visita: Visita) {
    if (!visita.tecnico_id) {
      return "-";
    }

    const tecnico = tecnicos[visita.tecnico_id];

    if (!tecnico) {
      return "-";
    }

    return `${tecnico.nombre}${
      tecnico.apellido ? ` ${tecnico.apellido}` : ""
    }`;
  }

  const visitasPendientes = useMemo(
    () =>
      visitas.filter(
        (visita) =>
          !visita.cerrada &&
          !visita.fecha_inicio &&
          !visita.fecha_fin
      ),
    [visitas]
  );

  const visitasEnCurso = useMemo(
    () =>
      visitas.filter(
        (visita) =>
          !visita.cerrada &&
          Boolean(visita.fecha_inicio) &&
          !visita.fecha_fin
      ),
    [visitas]
  );

  const visitasFinalizadas = useMemo(
    () =>
      visitas.filter(
        (visita) =>
          Boolean(visita.cerrada) ||
          Boolean(visita.fecha_fin)
      ),
    [visitas]
  );

  return (
    <>
      <Nav />

      <main className="container">
        {cargando && (
          <div className="card">
            <p style={{ margin: 0 }}>
              Cargando visitas...
            </p>
          </div>
        )}

        {!cargando && error && (
          <div className="card">
            <h2>
              No se pudieron cargar las visitas
            </h2>

            <p
              style={{
                color: "#dc2626",
              }}
            >
              {error}
            </p>

            <Link
              className="btn"
              href={`/clientes/${clientId}/establecimientos/${establecimientoId}`}
            >
              Volver
            </Link>
          </div>
        )}

        {!cargando &&
          !error &&
          establecimiento && (
            <>
              {/* ENCABEZADO */}

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 16,
                  marginBottom: 20,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <h1
                    style={{
                      marginBottom: 6,
                    }}
                  >
                    Visitas
                  </h1>

                  <p
                    style={{
                      margin: 0,
                      color: "#6b7280",
                    }}
                  >
                    {establecimiento.nombre}
                  </p>
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <Link
                    className="btn"
                    href={`/clientes/${clientId}/establecimientos/${establecimientoId}`}
                  >
                    Volver
                  </Link>

                  <Link
                    className="btn"
                    href={`/clientes/${clientId}/establecimientos/${establecimientoId}/visitas/nueva`}
                  >
                    Nueva visita
                  </Link>
                </div>
              </div>

              {/* RESUMEN */}

              <div style={resumenGridStyle}>
                <Resumen
                  titulo="Total"
                  valor={visitas.length}
                />

                <Resumen
                  titulo="Pendientes"
                  valor={visitasPendientes.length}
                />

                <Resumen
                  titulo="En curso"
                  valor={visitasEnCurso.length}
                />

                <Resumen
                  titulo="Finalizadas"
                  valor={visitasFinalizadas.length}
                />
              </div>

              {/* SIN VISITAS */}

              {visitas.length === 0 && (
                <div
                  className="card"
                  style={{
                    marginTop: 20,
                  }}
                >
                  <h2
                    style={{
                      marginTop: 0,
                    }}
                  >
                    Todavía no hay visitas
                  </h2>

                  <p>
                    No hay visitas registradas para este
                    establecimiento.
                  </p>

                  <Link
                    className="btn"
                    href={`/clientes/${clientId}/establecimientos/${establecimientoId}/visitas/nueva`}
                  >
                    Crear primera visita
                  </Link>
                </div>
              )}

              {/* TABLA */}

              {visitas.length > 0 && (
                <div
                  className="card"
                  style={{
                    overflowX: "auto",
                    marginTop: 20,
                  }}
                >
                  <table style={tableStyle}>
                    <thead>
                      <tr>
                        <th style={thStyle}>
                          Fecha programada
                        </th>

                        <th style={thStyle}>
                          Técnico
                        </th>

                        <th style={thStyle}>
                          Motivo
                        </th>

                        <th style={thStyle}>
                          Inicio
                        </th>

                        <th style={thStyle}>
                          Finalización
                        </th>

                        <th style={thStyle}>
                          Estado
                        </th>

                        <th style={thStyle}>
                          Acción
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {visitas.map((visita) => {
                        const estado =
                          obtenerEstado(visita);

                        return (
                          <tr key={visita.id}>
                            <td style={tdStyle}>
                              {formatearFecha(
                                visita.fecha_programada
                              )}
                            </td>

                            <td style={tdStyle}>
                              {obtenerTecnico(visita)}
                            </td>

                            <td style={tdStyle}>
                              {visita.motivo || "-"}
                            </td>

                            <td style={tdStyle}>
                              {formatearFecha(
                                visita.fecha_inicio
                              )}
                            </td>

                            <td style={tdStyle}>
                              {formatearFecha(
                                visita.fecha_fin
                              )}
                            </td>

                            <td style={tdStyle}>
                              <strong
                                style={obtenerEstiloEstado(
                                  estado
                                )}
                              >
                                {estado}
                              </strong>
                            </td>

                            <td style={tdStyle}>
                              <Link
                                className="btn"
                                href={`/clientes/${clientId}/establecimientos/${establecimientoId}/visitas/${visita.id}`}
                              >
                                Ver
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
      </main>
    </>
  );
}

function Resumen({
  titulo,
  valor,
}: {
  titulo: string;
  valor: number;
}) {
  return (
    <div
      className="card"
      style={{
        margin: 0,
      }}
    >
      <strong>
        {titulo}
      </strong>

      <p
        style={{
          margin: "8px 0 0",
          fontSize: 28,
          fontWeight: 700,
        }}
      >
        {valor}
      </p>
    </div>
  );
}

function obtenerEstiloEstado(
  estado: string
) {
  if (estado === "Finalizada") {
    return {
      color: "#166534",
    };
  }

  if (estado === "En curso") {
    return {
      color: "#1d4ed8",
    };
  }

  return {
    color: "#b45309",
  };
}

const resumenGridStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(160px, 1fr))",
  gap: 16,
};

const tableStyle = {
  width: "100%",
  minWidth: 1000,
  borderCollapse: "collapse" as const,
};

const thStyle = {
  textAlign: "left" as const,
  padding: "12px",
  borderBottom: "1px solid #d1d5db",
  whiteSpace: "nowrap" as const,
};

const tdStyle = {
  padding: "12px",
  borderBottom: "1px solid #e5e7eb",
  verticalAlign: "middle" as const,
};