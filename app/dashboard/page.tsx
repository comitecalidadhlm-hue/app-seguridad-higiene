"use client";

import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import Link from "next/link";

import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Actividad = {
  id: string;
  client_id: string;
  establishment_id: string;
  titulo: string;
  estado: string;
  prioridad: string | null;
  fecha_vencimiento: string | null;
};

type Documento = {
  id: string;
  client_id: string;
  establishment_id: string;
  titulo: string;
  tipo: string;
  estado: string;
  fecha_vencimiento: string | null;
};

type Riesgo = {
  id: string;
  client_id: string;
  establishment_id: string;
  titulo: string;
  sector: string | null;
  nivel_riesgo: number;
  estado: string;
};

type Visita = {
  id: string;
  client_id: string;
  establishment_id: string;
  fecha_programada: string | null;
  fecha_inicio: string | null;
  motivo: string | null;
  cerrada: boolean;
};

export default function DashboardPage() {
  const [
    cantidadClientes,
    setCantidadClientes,
  ] = useState(0);

  const [
    cantidadEstablecimientos,
    setCantidadEstablecimientos,
  ] = useState(0);

  const [actividades, setActividades] =
    useState<Actividad[]>([]);

  const [documentos, setDocumentos] =
    useState<Documento[]>([]);

  const [riesgos, setRiesgos] =
    useState<Riesgo[]>([]);

  const [visitas, setVisitas] =
    useState<Visita[]>([]);

  const [cargando, setCargando] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    async function cargarDashboard() {
      setCargando(true);
      setError("");

      const supabase =
        createClient();

      /*
       * CLIENTES
       */

      const {
        count: clientesCount,
        error: clientesError,
      } = await supabase
        .from("clients")
        .select("id", {
          count: "exact",
          head: true,
        });

      if (clientesError) {
        console.error(
          "Error al contar clientes:",
          clientesError
        );

        setError(
          "Algunos datos del dashboard no pudieron cargarse."
        );
      } else {
        setCantidadClientes(
          clientesCount || 0
        );
      }

      /*
       * ESTABLECIMIENTOS
       */

      const {
        count: establecimientosCount,
        error: establecimientosError,
      } = await supabase
        .from("establishments")
        .select("id", {
          count: "exact",
          head: true,
        });

      if (establecimientosError) {
        console.error(
          "Error al contar establecimientos:",
          establecimientosError
        );

        setError(
          "Algunos datos del dashboard no pudieron cargarse."
        );
      } else {
        setCantidadEstablecimientos(
          establecimientosCount || 0
        );
      }

      /*
       * ACTIVIDADES
       */

      const {
        data: actividadesData,
        error: actividadesError,
      } = await supabase
        .from("activities")
        .select(`
          id,
          client_id,
          establishment_id,
          titulo,
          estado,
          prioridad,
          fecha_vencimiento
        `)
        .order(
          "fecha_vencimiento",
          {
            ascending: true,
            nullsFirst: false,
          }
        );

      if (actividadesError) {
        console.error(
          "Error al cargar actividades:",
          actividadesError
        );

        setError(
          "Algunos datos del dashboard no pudieron cargarse."
        );
      } else {
        setActividades(
          actividadesData || []
        );
      }

      /*
       * DOCUMENTOS
       */

      const {
        data: documentosData,
        error: documentosError,
      } = await supabase
        .from("documents")
        .select(`
          id,
          client_id,
          establishment_id,
          titulo,
          tipo,
          estado,
          fecha_vencimiento
        `)
        .order(
          "fecha_vencimiento",
          {
            ascending: true,
            nullsFirst: false,
          }
        );

      if (documentosError) {
        console.error(
          "Error al cargar documentos:",
          documentosError
        );

        setError(
          "Algunos datos del dashboard no pudieron cargarse."
        );
      } else {
        setDocumentos(
          documentosData || []
        );
      }

      /*
       * RIESGOS
       */

      const {
        data: riesgosData,
        error: riesgosError,
      } = await supabase
        .from("risks")
        .select(`
          id,
          client_id,
          establishment_id,
          titulo,
          sector,
          nivel_riesgo,
          estado
        `)
        .order(
          "nivel_riesgo",
          {
            ascending: false,
          }
        );

      if (riesgosError) {
        console.error(
          "Error al cargar riesgos:",
          riesgosError
        );

        setError(
          "Algunos datos del dashboard no pudieron cargarse."
        );
      } else {
        setRiesgos(
          riesgosData || []
        );
      }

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
          client_id,
          establishment_id,
          fecha_programada,
          fecha_inicio,
          motivo,
          cerrada
        `)
        .order(
          "fecha_programada",
          {
            ascending: true,
            nullsFirst: false,
          }
        );

      if (visitasError) {
        console.error(
          "Error al cargar visitas:",
          visitasError
        );

        setError(
          "Algunos datos del dashboard no pudieron cargarse."
        );
      } else {
        setVisitas(
          visitasData || []
        );
      }

      setCargando(false);
    }

    cargarDashboard();
  }, []);

  /*
   * FECHAS
   */

  function obtenerHoy() {
    const hoy =
      new Date();

    hoy.setHours(
      0,
      0,
      0,
      0
    );

    return hoy;
  }

  function convertirFecha(
    fecha: string
  ) {
    return new Date(
      `${fecha.substring(
        0,
        10
      )}T00:00:00`
    );
  }

  function formatearFecha(
    fecha: string | null
  ) {
    if (!fecha) {
      return "-";
    }

    return convertirFecha(
      fecha
    ).toLocaleDateString(
      "es-AR"
    );
  }

  /*
   * DOCUMENTACIÓN
   */

  function calcularEstadoDocumento(
    documento: Documento
  ) {
    if (
      documento.estado ===
      "archivado"
    ) {
      return "Archivado";
    }

    if (
      !documento.fecha_vencimiento
    ) {
      return "Vigente";
    }

    const hoy =
      obtenerHoy();

    const vencimiento =
      convertirFecha(
        documento.fecha_vencimiento
      );

    const diferencia =
      vencimiento.getTime() -
      hoy.getTime();

    const dias =
      Math.ceil(
        diferencia /
          (1000 *
            60 *
            60 *
            24)
      );

    if (dias < 0) {
      return "Vencido";
    }

    if (dias <= 30) {
      return "Por vencer";
    }

    return "Vigente";
  }

  /*
   * ACTIVIDADES
   */

  const actividadesPendientes =
    useMemo(
      () =>
        actividades.filter(
          (actividad) =>
            actividad.estado !==
            "finalizada"
        ),
      [actividades]
    );

  const actividadesVencidas =
    useMemo(() => {
      const hoy =
        obtenerHoy();

      return actividades.filter(
        (actividad) => {
          if (
            actividad.estado ===
              "finalizada" ||
            !actividad.fecha_vencimiento
          ) {
            return false;
          }

          return (
            convertirFecha(
              actividad.fecha_vencimiento
            ) < hoy
          );
        }
      );
    }, [actividades]);

  /*
   * DOCUMENTACIÓN
   */

  const documentosPorVencer =
    useMemo(
      () =>
        documentos.filter(
          (documento) =>
            calcularEstadoDocumento(
              documento
            ) ===
            "Por vencer"
        ),
      [documentos]
    );

  const documentosVencidos =
    useMemo(
      () =>
        documentos.filter(
          (documento) =>
            calcularEstadoDocumento(
              documento
            ) ===
            "Vencido"
        ),
      [documentos]
    );

  const documentosAtencion =
    useMemo(
      () => [
        ...documentosVencidos,
        ...documentosPorVencer,
      ],
      [
        documentosVencidos,
        documentosPorVencer,
      ]
    );

  /*
   * RIESGOS
   */

  const riesgosAbiertos =
    useMemo(
      () =>
        riesgos.filter(
          (riesgo) =>
            riesgo.estado !==
            "cerrado"
        ),
      [riesgos]
    );

  const riesgosAltos =
    useMemo(
      () =>
        riesgosAbiertos.filter(
          (riesgo) =>
            riesgo.nivel_riesgo >=
            10
        ),
      [riesgosAbiertos]
    );

  /*
   * VISITAS
   */

  const visitasPendientes =
    useMemo(
      () =>
        visitas.filter(
          (visita) =>
            !visita.cerrada
        ),
      [visitas]
    );

  /*
   * CARGANDO
   */

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p>
              Cargando dashboard...
            </p>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Nav />

      <main className="container">
        {/* ENCABEZADO */}

        <div
          style={{
            marginBottom: 24,
          }}
        >
          <h1
            style={{
              marginBottom: 6,
            }}
          >
            Dashboard
          </h1>

          <p
            style={{
              margin: 0,
            }}
          >
            Resumen general de Seguridad e Higiene
          </p>
        </div>

        {error && (
          <div
            className="card"
            style={{
              marginBottom: 20,
              border:
                "1px solid #d97706",
            }}
          >
            <p
              style={{
                margin: 0,
                color:
                  "#92400e",
              }}
            >
              {error}
            </p>
          </div>
        )}

        {/* INDICADORES */}

        <div
          style={
            indicadoresStyle
          }
        >
          <IndicadorLink
            titulo="Clientes"
            valor={
              cantidadClientes
            }
            href="/clientes"
          />

          <IndicadorLink
            titulo="Establecimientos"
            valor={
              cantidadEstablecimientos
            }
            href="/clientes"
          />

          <IndicadorLink
            titulo="Visitas pendientes"
            valor={
              visitasPendientes.length
            }
            href="#visitas-pendientes"
          />

          <IndicadorLink
            titulo="Actividades pendientes"
            valor={
              actividadesPendientes.length
            }
            href="#actividades-pendientes"
          />

          <IndicadorLink
            titulo="Actividades vencidas"
            valor={
              actividadesVencidas.length
            }
            href="#actividades-pendientes"
            alerta={
              actividadesVencidas.length >
              0
            }
          />

          <IndicadorLink
            titulo="Documentos por vencer"
            valor={
              documentosPorVencer.length
            }
            href="#documentacion-atencion"
            advertencia={
              documentosPorVencer.length >
              0
            }
          />

          <IndicadorLink
            titulo="Documentos vencidos"
            valor={
              documentosVencidos.length
            }
            href="#documentacion-atencion"
            alerta={
              documentosVencidos.length >
              0
            }
          />

          <IndicadorLink
            titulo="Riesgos altos / críticos"
            valor={
              riesgosAltos.length
            }
            href="#riesgos-altos"
            alerta={
              riesgosAltos.length >
              0
            }
          />
        </div>

        {/* DOCUMENTACIÓN */}

        <SeccionDashboard
          id="documentacion-atencion"
          titulo="Documentación que requiere atención"
        >
          {documentosAtencion.length ===
          0 ? (
            <p>
              No hay documentación vencida ni próxima a vencer.
            </p>
          ) : (
            <div
              style={{
                overflowX:
                  "auto",
              }}
            >
              <table
                style={
                  tableStyle
                }
              >
                <thead>
                  <tr>
                    <th style={thStyle}>
                      Documento
                    </th>

                    <th style={thStyle}>
                      Tipo
                    </th>

                    <th style={thStyle}>
                      Vencimiento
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
                  {documentosAtencion
                    .slice(
                      0,
                      10
                    )
                    .map(
                      (
                        documento
                      ) => {
                        const estado =
                          calcularEstadoDocumento(
                            documento
                          );

                        return (
                          <tr
                            key={
                              documento.id
                            }
                          >
                            <td
                              style={
                                tdStyle
                              }
                            >
                              <strong>
                                {
                                  documento.titulo
                                }
                              </strong>
                            </td>

                            <td
                              style={
                                tdStyle
                              }
                            >
                              {
                                documento.tipo
                              }
                            </td>

                            <td
                              style={
                                tdStyle
                              }
                            >
                              {formatearFecha(
                                documento.fecha_vencimiento
                              )}
                            </td>

                            <td
                              style={
                                tdStyle
                              }
                            >
                              <strong
                                style={{
                                  color:
                                    estado ===
                                    "Vencido"
                                      ? "#b91c1c"
                                      : "#b45309",
                                }}
                              >
                                {
                                  estado
                                }
                              </strong>
                            </td>

                            <td
                              style={
                                tdStyle
                              }
                            >
                              <Link
                                className="btn"
                                href={`/clientes/${documento.client_id}/establecimientos/${documento.establishment_id}/documentacion/${documento.id}`}
                              >
                                Ver
                              </Link>
                            </td>
                          </tr>
                        );
                      }
                    )}
                </tbody>
              </table>
            </div>
          )}
        </SeccionDashboard>

        {/* ACTIVIDADES */}

        <SeccionDashboard
          id="actividades-pendientes"
          titulo="Actividades pendientes"
        >
          {actividadesPendientes.length ===
          0 ? (
            <p>
              No hay actividades pendientes.
            </p>
          ) : (
            <div
              style={{
                overflowX:
                  "auto",
              }}
            >
              <table
                style={
                  tableStyle
                }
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
                      Vencimiento
                    </th>

                    <th style={thStyle}>
                      Situación
                    </th>

                    <th style={thStyle}>
                      Acción
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {actividadesPendientes
                    .slice(
                      0,
                      10
                    )
                    .map(
                      (
                        actividad
                      ) => {
                        let vencida =
                          false;

                        if (
                          actividad.fecha_vencimiento
                        ) {
                          vencida =
                            convertirFecha(
                              actividad.fecha_vencimiento
                            ) <
                            obtenerHoy();
                        }

                        return (
                          <tr
                            key={
                              actividad.id
                            }
                          >
                            <td
                              style={
                                tdStyle
                              }
                            >
                              <strong>
                                {
                                  actividad.titulo
                                }
                              </strong>
                            </td>

                            <td
                              style={
                                tdStyle
                              }
                            >
                              {actividad.prioridad ||
                                "-"}
                            </td>

                            <td
                              style={
                                tdStyle
                              }
                            >
                              {formatearFecha(
                                actividad.fecha_vencimiento
                              )}
                            </td>

                            <td
                              style={
                                tdStyle
                              }
                            >
                              <strong
                                style={{
                                  color:
                                    vencida
                                      ? "#b91c1c"
                                      : "#111827",
                                }}
                              >
                                {vencida
                                  ? "Vencida"
                                  : "Pendiente"}
                              </strong>
                            </td>

                            <td
                              style={
                                tdStyle
                              }
                            >
                              <Link
                                className="btn"
                                href={`/clientes/${actividad.client_id}/establecimientos/${actividad.establishment_id}/actividades/${actividad.id}`}
                              >
                                Ver
                              </Link>
                            </td>
                          </tr>
                        );
                      }
                    )}
                </tbody>
              </table>
            </div>
          )}
        </SeccionDashboard>

        {/* RIESGOS */}

        <SeccionDashboard
          id="riesgos-altos"
          titulo="Riesgos altos y críticos"
        >
          {riesgosAltos.length ===
          0 ? (
            <p>
              No hay riesgos altos o críticos abiertos.
            </p>
          ) : (
            <div
              style={{
                overflowX:
                  "auto",
              }}
            >
              <table
                style={
                  tableStyle
                }
              >
                <thead>
                  <tr>
                    <th style={thStyle}>
                      Riesgo
                    </th>

                    <th style={thStyle}>
                      Sector
                    </th>

                    <th style={thStyle}>
                      Nivel
                    </th>

                    <th style={thStyle}>
                      Acción
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {riesgosAltos
                    .slice(
                      0,
                      10
                    )
                    .map(
                      (
                        riesgo
                      ) => (
                        <tr
                          key={
                            riesgo.id
                          }
                        >
                          <td
                            style={
                              tdStyle
                            }
                          >
                            <strong>
                              {
                                riesgo.titulo
                              }
                            </strong>
                          </td>

                          <td
                            style={
                              tdStyle
                            }
                          >
                            {riesgo.sector ||
                              "-"}
                          </td>

                          <td
                            style={
                              tdStyle
                            }
                          >
                            <strong
                              style={{
                                color:
                                  riesgo.nivel_riesgo >=
                                  16
                                    ? "#991b1b"
                                    : "#c2410c",
                              }}
                            >
                              {riesgo.nivel_riesgo >=
                              16
                                ? "Crítico"
                                : "Alto"}{" "}
                              (
                              {
                                riesgo.nivel_riesgo
                              }
                              )
                            </strong>
                          </td>

                          <td
                            style={
                              tdStyle
                            }
                          >
                            <Link
                              className="btn"
                              href={`/clientes/${riesgo.client_id}/establecimientos/${riesgo.establishment_id}/riesgos/${riesgo.id}`}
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
        </SeccionDashboard>

        {/* VISITAS */}

        <SeccionDashboard
          id="visitas-pendientes"
          titulo="Visitas pendientes"
        >
          {visitasPendientes.length ===
          0 ? (
            <p>
              No hay visitas pendientes.
            </p>
          ) : (
            <div
              style={{
                overflowX:
                  "auto",
              }}
            >
              <table
                style={
                  tableStyle
                }
              >
                <thead>
                  <tr>
                    <th style={thStyle}>
                      Fecha
                    </th>

                    <th style={thStyle}>
                      Motivo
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
                  {visitasPendientes
                    .slice(
                      0,
                      10
                    )
                    .map(
                      (
                        visita
                      ) => (
                        <tr
                          key={
                            visita.id
                          }
                        >
                          <td
                            style={
                              tdStyle
                            }
                          >
                            {formatearFecha(
                              visita.fecha_programada
                            )}
                          </td>

                          <td
                            style={
                              tdStyle
                            }
                          >
                            {visita.motivo ||
                              "-"}
                          </td>

                          <td
                            style={
                              tdStyle
                            }
                          >
                            {visita.fecha_inicio
                              ? "En curso"
                              : "Pendiente"}
                          </td>

                          <td
                            style={
                              tdStyle
                            }
                          >
                            <Link
                              className="btn"
                              href={`/clientes/${visita.client_id}/establecimientos/${visita.establishment_id}/visitas/${visita.id}`}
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
        </SeccionDashboard>
      </main>

      <style jsx global>{`
        html {
          scroll-behavior: smooth;
        }

        .dashboard-card-link {
          display: block;
          color: inherit;
          text-decoration: none;
          border-radius: 12px;
          transition:
            transform 0.15s ease,
            box-shadow 0.15s ease;
        }

        .dashboard-card-link:hover {
          transform: translateY(-2px);
        }

        .dashboard-card-link:focus-visible {
          outline: 3px solid #94a3b8;
          outline-offset: 3px;
        }

        .dashboard-section {
          scroll-margin-top: 90px;
        }
      `}</style>
    </>
  );
}

/*
 * TARJETA CLICKEABLE
 */

function IndicadorLink({
  titulo,
  valor,
  href,
  alerta = false,
  advertencia = false,
}: {
  titulo: string;
  valor: number;
  href: string;
  alerta?: boolean;
  advertencia?: boolean;
}) {
  let color =
    "#111827";

  if (alerta) {
    color =
      "#b91c1c";
  } else if (
    advertencia
  ) {
    color =
      "#b45309";
  }

  return (
    <Link
      href={href}
      className="dashboard-card-link"
      aria-label={`${titulo}: ${valor}`}
    >
      <div
        className="card"
        style={{
          margin: 0,
          height: "100%",
          boxSizing:
            "border-box",
          cursor: "pointer",
        }}
      >
        <strong>
          {titulo}
        </strong>

        <p
          style={{
            margin:
              "10px 0 4px",
            fontSize: 30,
            fontWeight: 700,
            color,
          }}
        >
          {valor}
        </p>

        <span
          style={{
            fontSize: 13,
            color: "#6b7280",
          }}
        >
          Ver detalle →
        </span>
      </div>
    </Link>
  );
}

/*
 * SECCIÓN
 */

function SeccionDashboard({
  id,
  titulo,
  children,
}: {
  id: string;
  titulo: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="card dashboard-section"
      style={{
        marginTop: 20,
      }}
    >
      <h2
        style={{
          marginTop: 0,
        }}
      >
        {titulo}
      </h2>

      {children}
    </section>
  );
}

/*
 * ESTILOS
 */

const indicadoresStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(190px, 1fr))",
  gap: 16,
};

const tableStyle = {
  width: "100%",
  minWidth: 700,
  borderCollapse:
    "collapse" as const,
};

const thStyle = {
  padding: "12px",
  textAlign:
    "left" as const,
  borderBottom:
    "1px solid #d1d5db",
  whiteSpace:
    "nowrap" as const,
};

const tdStyle = {
  padding: "12px",
  borderBottom:
    "1px solid #e5e7eb",
  verticalAlign:
    "top" as const,
};