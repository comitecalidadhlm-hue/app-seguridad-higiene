"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Actividad = {
  id: string;
  titulo: string;
  descripcion: string | null;
  estado: string;
  prioridad: string | null;
  responsable_id: string | null;
  fecha_inicio: string | null;
  fecha_vencimiento: string | null;
  fecha_finalizacion: string | null;
};

type Establecimiento = {
  id: string;
  nombre: string;
};

export default function ActividadesPage() {
  const params = useParams();

  const clientId = params.id as string;
  const establecimientoId = params.establecimientoId as string;

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function cargarDatos() {
      setCargando(true);
      setError("");

      const supabase = createClient();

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
        setError(
          `No se pudo cargar el establecimiento: ${establecimientoError.message}`
        );
        setCargando(false);
        return;
      }

      setEstablecimiento(establecimientoData);

      const {
        data: actividadesData,
        error: actividadesError,
      } = await supabase
        .from("activities")
        .select(`
          id,
          titulo,
          descripcion,
          estado,
          prioridad,
          responsable_id,
          fecha_inicio,
          fecha_vencimiento,
          fecha_finalizacion
        `)
        .eq("client_id", clientId)
        .eq("establishment_id", establecimientoId)
        .order("created_at", {
          ascending: false,
        });

      if (actividadesError) {
        console.error(
          "Error al cargar actividades:",
          actividadesError
        );

        setError(
          `No se pudieron cargar las actividades: ${actividadesError.message}`
        );

        setCargando(false);
        return;
      }

      setActividades(actividadesData ?? []);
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

    return new Date(
      `${fecha}T00:00:00`
    ).toLocaleDateString("es-AR");
  }

  return (
    <>
      <Nav />

      <main className="container">
        {cargando && (
          <div className="card">
            <p>Cargando actividades...</p>
          </div>
        )}

        {!cargando && error && (
          <div className="card">
            <p style={{ color: "#dc2626" }}>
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
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 16,
                  marginBottom: 20,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <h1 style={{ marginBottom: 6 }}>
                    Actividades
                  </h1>

                  <p style={{ margin: 0 }}>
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
                    href={`/clientes/${clientId}/establecimientos/${establecimientoId}/actividades/nueva`}
                  >
                    Nueva actividad
                  </Link>
                </div>
              </div>

              {actividades.length === 0 && (
                <div className="card">
                  <p>
                    Todavía no hay actividades
                    cargadas para este
                    establecimiento.
                  </p>
                </div>
              )}

              {actividades.length > 0 && (
                <div
                  className="card"
                  style={{
                    overflowX: "auto",
                  }}
                >
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                    }}
                  >
                    <thead>
                      <tr>
                        <th style={thStyle}>
                          Actividad
                        </th>

                        <th style={thStyle}>
                          Prioridad
                        </th>

                        <th style={thStyle}>
                          Inicio
                        </th>

                        <th style={thStyle}>
                          Vencimiento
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
                      {actividades.map(
                        (actividad) => (
                          <tr key={actividad.id}>
                            <td style={tdStyle}>
                              <strong>
                                {actividad.titulo}
                              </strong>

                              {actividad.descripcion && (
                                <div
                                  style={{
                                    marginTop: 4,
                                    fontSize: 14,
                                  }}
                                >
                                  {
                                    actividad.descripcion
                                  }
                                </div>
                              )}
                            </td>

                            <td style={tdStyle}>
                              {actividad.prioridad ||
                                "-"}
                            </td>

                            <td style={tdStyle}>
                              {formatearFecha(
                                actividad.fecha_inicio
                              )}
                            </td>

                            <td style={tdStyle}>
                              {formatearFecha(
                                actividad.fecha_vencimiento
                              )}
                            </td>

                            <td style={tdStyle}>
                              {formatearFecha(
                                actividad.fecha_finalizacion
                              )}
                            </td>

                            <td style={tdStyle}>
                              {actividad.estado}
                            </td>

                            <td style={tdStyle}>
                              <Link
                                className="btn"
                                href={`/clientes/${clientId}/establecimientos/${establecimientoId}/actividades/${actividad.id}`}
                              >
                                Ver
                              </Link>
                            </td>
                          </tr>
                        )
                      )}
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

const thStyle = {
  textAlign: "left" as const,
  padding: "12px",
  borderBottom: "1px solid #ddd",
  whiteSpace: "nowrap" as const,
};

const tdStyle = {
  padding: "12px",
  borderBottom: "1px solid #eee",
  verticalAlign: "top" as const,
};