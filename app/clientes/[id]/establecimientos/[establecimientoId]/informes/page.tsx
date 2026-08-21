"use client";

import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import Link from "next/link";
import { useParams } from "next/navigation";

import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Establecimiento = {
  id: string;
  client_id: string;
  nombre: string;
  actividad: string | null;
  direccion: string | null;
  localidad: string | null;
  provincia: string | null;
  cantidad_trabajadores: number | null;
  superficie_m2: number | null;
  observaciones: string | null;
  activo: boolean;
};

type Visita = {
  id: string;
  fecha_programada: string | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  motivo: string | null;
  observaciones: string | null;
  cerrada: boolean;
};

type Actividad = {
  id: string;
  titulo: string;
  descripcion: string | null;
  estado: string;
  prioridad: string | null;
  fecha_inicio: string | null;
  fecha_vencimiento: string | null;
  fecha_finalizacion: string | null;
};

type Documento = {
  id: string;
  titulo: string;
  tipo: string;
  estado: string;
  fecha_emision: string | null;
  fecha_vencimiento: string | null;
};

type Riesgo = {
  id: string;
  titulo: string;
  sector: string | null;
  probabilidad: number;
  consecuencia: number;
  nivel_riesgo: number;
  estado: string;
};

export default function InformesPage() {
  const params = useParams();

  const clientId = params.id as string;
  const establecimientoId =
    params.establecimientoId as string;

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [visitas, setVisitas] =
    useState<Visita[]>([]);

  const [actividades, setActividades] =
    useState<Actividad[]>([]);

  const [documentos, setDocumentos] =
    useState<Documento[]>([]);

  const [riesgos, setRiesgos] =
    useState<Riesgo[]>([]);

  const [cargando, setCargando] =
    useState(true);

  const [error, setError] =
    useState("");

  const baseUrl =
    `/clientes/${clientId}/establecimientos/${establecimientoId}`;

  const fechaInforme = useMemo(() => {
    return new Date().toLocaleDateString(
      "es-AR"
    );
  }, []);

  useEffect(() => {
    async function cargarInforme() {
      setCargando(true);
      setError("");

      const supabase =
        createClient();

      /*
       * ESTABLECIMIENTO
       */

      const {
        data: establecimientoData,
        error: establecimientoError,
      } = await supabase
        .from("establishments")
        .select(`
          id,
          client_id,
          nombre,
          actividad,
          direccion,
          localidad,
          provincia,
          cantidad_trabajadores,
          superficie_m2,
          observaciones,
          activo
        `)
        .eq(
          "id",
          establecimientoId
        )
        .eq(
          "client_id",
          clientId
        )
        .single();

      if (
        establecimientoError
      ) {
        setError(
          `No se pudo cargar el establecimiento: ${establecimientoError.message}`
        );

        setCargando(false);
        return;
      }

      setEstablecimiento(
        establecimientoData
      );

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
          fecha_programada,
          fecha_inicio,
          fecha_fin,
          motivo,
          observaciones,
          cerrada
        `)
        .eq(
          "client_id",
          clientId
        )
        .eq(
          "establishment_id",
          establecimientoId
        )
        .order(
          "fecha_programada",
          {
            ascending: false,
          }
        );

      if (visitasError) {
        console.error(
          "Error al cargar visitas:",
          visitasError
        );
      } else {
        setVisitas(
          visitasData || []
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
          titulo,
          descripcion,
          estado,
          prioridad,
          fecha_inicio,
          fecha_vencimiento,
          fecha_finalizacion
        `)
        .eq(
          "client_id",
          clientId
        )
        .eq(
          "establishment_id",
          establecimientoId
        )
        .order(
          "fecha_vencimiento",
          {
            ascending: true,
          }
        );

      if (
        actividadesError
      ) {
        console.error(
          "Error al cargar actividades:",
          actividadesError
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
          titulo,
          tipo,
          estado,
          fecha_emision,
          fecha_vencimiento
        `)
        .eq(
          "client_id",
          clientId
        )
        .eq(
          "establishment_id",
          establecimientoId
        )
        .order(
          "fecha_vencimiento",
          {
            ascending: true,
            nullsFirst: false,
          }
        );

      if (
        documentosError
      ) {
        console.error(
          "Error al cargar documentos:",
          documentosError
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
          titulo,
          sector,
          probabilidad,
          consecuencia,
          nivel_riesgo,
          estado
        `)
        .eq(
          "client_id",
          clientId
        )
        .eq(
          "establishment_id",
          establecimientoId
        )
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
      } else {
        setRiesgos(
          riesgosData || []
        );
      }

      setCargando(false);
    }

    if (
      clientId &&
      establecimientoId
    ) {
      cargarInforme();
    }
  }, [
    clientId,
    establecimientoId,
  ]);

  function formatearFecha(
    fecha: string | null
  ) {
    if (!fecha) {
      return "-";
    }

    const fechaSimple =
      fecha.substring(0, 10);

    return new Date(
      `${fechaSimple}T00:00:00`
    ).toLocaleDateString(
      "es-AR"
    );
  }

  function calcularEstadoDocumento(
    fechaVencimiento:
      | string
      | null,
    estadoGuardado: string
  ) {
    if (
      estadoGuardado ===
      "archivado"
    ) {
      return "Archivado";
    }

    if (!fechaVencimiento) {
      return "Vigente";
    }

    const hoy =
      new Date();

    hoy.setHours(
      0,
      0,
      0,
      0
    );

    const vencimiento =
      new Date(
        `${fechaVencimiento}T00:00:00`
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

  function mostrarNivelRiesgo(
    nivel: number
  ) {
    if (nivel >= 16) {
      return "Crítico";
    }

    if (nivel >= 10) {
      return "Alto";
    }

    if (nivel >= 5) {
      return "Medio";
    }

    return "Bajo";
  }

  function estiloNivelRiesgo(
    nivel: number
  ) {
    if (nivel >= 16) {
      return {
        color: "#991b1b",
        fontWeight: 700,
      };
    }

    if (nivel >= 10) {
      return {
        color: "#c2410c",
        fontWeight: 700,
      };
    }

    if (nivel >= 5) {
      return {
        color: "#a16207",
        fontWeight: 700,
      };
    }

    return {
      color: "#166534",
      fontWeight: 700,
    };
  }

  function imprimirInforme() {
    window.print();
  }

  /*
   * RESÚMENES
   */

  const visitasFinalizadas =
    useMemo(
      () =>
        visitas.filter(
          (visita) =>
            visita.cerrada
        ),
      [visitas]
    );

  const visitasPendientes =
    useMemo(
      () =>
        visitas.filter(
          (visita) =>
            !visita.cerrada
        ),
      [visitas]
    );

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

  const actividadesFinalizadas =
    useMemo(
      () =>
        actividades.filter(
          (actividad) =>
            actividad.estado ===
            "finalizada"
        ),
      [actividades]
    );

  const documentosVencidos =
    useMemo(
      () =>
        documentos.filter(
          (documento) =>
            calcularEstadoDocumento(
              documento.fecha_vencimiento,
              documento.estado
            ) ===
            "Vencido"
        ),
      [documentos]
    );

  const documentosPorVencer =
    useMemo(
      () =>
        documentos.filter(
          (documento) =>
            calcularEstadoDocumento(
              documento.fecha_vencimiento,
              documento.estado
            ) ===
            "Por vencer"
        ),
      [documentos]
    );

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
        riesgos.filter(
          (riesgo) =>
            riesgo.nivel_riesgo >=
              10 &&
            riesgo.estado !==
              "cerrado"
        ),
      [riesgos]
    );

  /*
   * CARGANDO
   */

  if (cargando) {
    return (
      <>
        <div className="no-print">
          <Nav />
        </div>

        <main className="container">
          <div className="card">
            <p>
              Generando informe...
            </p>
          </div>
        </main>
      </>
    );
  }

  /*
   * ERROR
   */

  if (
    error ||
    !establecimiento
  ) {
    return (
      <>
        <div className="no-print">
          <Nav />
        </div>

        <main className="container">
          <div className="card">
            <p
              style={{
                color:
                  "#dc2626",
              }}
            >
              {error ||
                "No se encontró el establecimiento."}
            </p>
          </div>

          <Link
            className="btn"
            href={baseUrl}
            style={{
              marginTop: 20,
            }}
          >
            Volver
          </Link>
        </main>
      </>
    );
  }

  return (
    <>
      {/* NAVEGACIÓN */}

      <div className="no-print">
        <Nav />
      </div>

      <main
        className="container print-report"
      >
        {/* ENCABEZADO */}

        <div
          className="report-header"
        >
          <div>
            <p
              className="print-only report-brand"
            >
              Seguridad e Higiene
            </p>

            <h1>
              Informe del establecimiento
            </h1>

            <p
              className="report-establishment"
            >
              {
                establecimiento.nombre
              }
            </p>

            <p
              className="print-only report-date"
            >
              Fecha de emisión:{" "}
              {fechaInforme}
            </p>
          </div>

          <div
            className="no-print report-actions"
          >
            <Link
              className="btn"
              href={baseUrl}
            >
              Volver
            </Link>

            <button
              className="btn"
              type="button"
              onClick={
                imprimirInforme
              }
            >
              Imprimir / Guardar PDF
            </button>
          </div>
        </div>

        {/* DATOS GENERALES */}

        <div
          className="card print-card"
        >
          <h2>
            Datos generales
          </h2>

          <div
            className="print-data-grid"
            style={gridStyle}
          >
            <Dato
              titulo="Establecimiento"
              valor={
                establecimiento.nombre
              }
            />

            <Dato
              titulo="Actividad"
              valor={
                establecimiento.actividad
              }
            />

            <Dato
              titulo="Dirección"
              valor={
                establecimiento.direccion
              }
            />

            <Dato
              titulo="Localidad"
              valor={
                establecimiento.localidad
              }
            />

            <Dato
              titulo="Provincia"
              valor={
                establecimiento.provincia
              }
            />

            <Dato
              titulo="Trabajadores"
              valor={
                establecimiento
                  .cantidad_trabajadores !==
                null
                  ? String(
                      establecimiento
                        .cantidad_trabajadores
                    )
                  : null
              }
            />

            <Dato
              titulo="Superficie"
              valor={
                establecimiento
                  .superficie_m2 !==
                null
                  ? `${establecimiento.superficie_m2} m²`
                  : null
              }
            />
          </div>
        </div>

        {/* RESUMEN */}

        <div
          className="card print-card"
        >
          <h2>
            Resumen
          </h2>

          <div
            className="print-summary-grid"
            style={
              resumenGridStyle
            }
          >
            <Resumen
              titulo="Visitas"
              valor={
                visitas.length
              }
              detalle={`${visitasFinalizadas.length} finalizadas · ${visitasPendientes.length} pendientes`}
            />

            <Resumen
              titulo="Actividades pendientes"
              valor={
                actividadesPendientes.length
              }
              detalle={`${actividadesFinalizadas.length} finalizadas`}
            />

            <Resumen
              titulo="Documentos por vencer"
              valor={
                documentosPorVencer.length
              }
              detalle={`${documentosVencidos.length} vencidos`}
            />

            <Resumen
              titulo="Riesgos abiertos"
              valor={
                riesgosAbiertos.length
              }
              detalle={`${riesgosAltos.length} altos o críticos`}
            />
          </div>
        </div>

        {/* DOCUMENTACIÓN */}

        <Seccion
          titulo="Documentación que requiere atención"
          enlace={`${baseUrl}/documentacion`}
          textoEnlace="Ver documentación"
        >
          {documentosVencidos.length ===
            0 &&
          documentosPorVencer.length ===
            0 ? (
            <p>
              No hay documentos
              vencidos ni próximos a
              vencer.
            </p>
          ) : (
            <div
              className="table-wrapper"
            >
              <table
                style={
                  tableStyle
                }
              >
                <thead>
                  <tr>
                    <th
                      style={
                        thStyle
                      }
                    >
                      Documento
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Tipo
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Vencimiento
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Estado
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {[
                    ...documentosVencidos,
                    ...documentosPorVencer,
                  ].map(
                    (
                      documento
                    ) => {
                      const estado =
                        calcularEstadoDocumento(
                          documento.fecha_vencimiento,
                          documento.estado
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
                            {
                              documento.titulo
                            }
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
                        </tr>
                      );
                    }
                  )}
                </tbody>
              </table>
            </div>
          )}
        </Seccion>

        {/* ACTIVIDADES */}

        <Seccion
          titulo="Actividades pendientes"
          enlace={`${baseUrl}/actividades`}
          textoEnlace="Ver actividades"
        >
          {actividadesPendientes.length ===
          0 ? (
            <p>
              No hay actividades
              pendientes.
            </p>
          ) : (
            <div
              className="table-wrapper"
            >
              <table
                style={
                  tableStyle
                }
              >
                <thead>
                  <tr>
                    <th
                      style={
                        thStyle
                      }
                    >
                      Actividad
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Prioridad
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Estado
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Vencimiento
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {actividadesPendientes.map(
                    (
                      actividad
                    ) => (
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
                          {
                            actividad.estado
                          }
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
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
        </Seccion>

        {/* RIESGOS */}

        <Seccion
          titulo="Riesgos abiertos"
          enlace={`${baseUrl}/riesgos`}
          textoEnlace="Ver riesgos"
        >
          {riesgosAbiertos.length ===
          0 ? (
            <p>
              No hay riesgos abiertos.
            </p>
          ) : (
            <div
              className="table-wrapper"
            >
              <table
                style={
                  tableStyle
                }
              >
                <thead>
                  <tr>
                    <th
                      style={
                        thStyle
                      }
                    >
                      Riesgo
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Sector
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Nivel
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Estado
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {riesgosAbiertos.map(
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
                          {
                            riesgo.titulo
                          }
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
                            style={estiloNivelRiesgo(
                              riesgo.nivel_riesgo
                            )}
                          >
                            {mostrarNivelRiesgo(
                              riesgo.nivel_riesgo
                            )}{" "}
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
                          {
                            riesgo.estado
                          }
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
        </Seccion>

        {/* VISITAS */}

        <Seccion
          titulo="Últimas visitas"
          enlace={`${baseUrl}/visitas`}
          textoEnlace="Ver visitas"
        >
          {visitas.length ===
          0 ? (
            <p>
              No hay visitas
              registradas.
            </p>
          ) : (
            <div
              className="table-wrapper"
            >
              <table
                style={
                  tableStyle
                }
              >
                <thead>
                  <tr>
                    <th
                      style={
                        thStyle
                      }
                    >
                      Fecha
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Motivo
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Estado
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {visitas
                    .slice(0, 5)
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
                            {visita.cerrada
                              ? "Finalizada"
                              : visita.fecha_inicio
                                ? "En curso"
                                : "Pendiente"}
                          </td>
                        </tr>
                      )
                    )}
                </tbody>
              </table>
            </div>
          )}
        </Seccion>

        {/* PIE DEL INFORME */}

        <div
          className="print-only report-footer"
        >
          <p>
            Informe generado por el
            sistema de Seguridad e
            Higiene.
          </p>

          <p>
            Fecha de emisión:{" "}
            {fechaInforme}
          </p>
        </div>
      </main>

      {/* ESTILOS */}

      <style jsx global>{`
        .print-only {
          display: none;
        }

        .report-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 20px;
          flex-wrap: wrap;
          margin-bottom: 20px;
        }

        .report-header h1 {
          margin: 0 0 6px;
        }

        .report-establishment {
          margin: 0;
        }

        .report-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .print-card,
        .print-section {
          margin-bottom: 20px;
        }

        .table-wrapper {
          overflow-x: auto;
        }

        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm 10mm 12mm 10mm;
          }

          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          html,
          body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }

          body {
            font-size: 10pt !important;
            line-height: 1.25 !important;
          }

          /*
           * OCULTAR ELEMENTOS
           */

          .no-print {
            display: none !important;
          }

          .print-only {
            display: block !important;
          }

          /*
           * CONTENEDOR
           */

          .print-report {
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          /*
           * ENCABEZADO
           */

          .report-header {
            display: block !important;
            margin: 0 0 10px !important;
            padding: 0 0 8px !important;
            border-bottom: 2px solid #111827 !important;

            break-after: avoid-page;
            page-break-after: avoid;
          }

          .report-brand {
            margin: 0 0 3px !important;
            font-size: 9pt !important;
            font-weight: 700 !important;
          }

          .report-header h1 {
            margin: 0 0 3px !important;
            font-size: 19pt !important;
            line-height: 1.1 !important;
          }

          .report-establishment {
            margin: 0 0 2px !important;
            font-size: 10pt !important;
          }

          .report-date {
            margin: 0 !important;
            font-size: 8pt !important;
          }

          /*
           * CARDS
           */

          .print-card,
          .print-section {
            background: #ffffff !important;

            box-shadow: none !important;

            border:
              1px solid #d1d5db !important;

            border-radius:
              6px !important;

            padding:
              9px !important;

            margin:
              0 0 8px !important;
          }

          /*
           * EVITAR CORTES
           */

          .print-card {
            break-inside:
              avoid-page !important;

            page-break-inside:
              avoid !important;
          }

          .print-section {
            break-inside:
              avoid-page !important;

            page-break-inside:
              avoid !important;
          }

          /*
           * TÍTULOS
           */

          .print-report h2 {
            margin:
              0 0 7px !important;

            font-size:
              12pt !important;

            line-height:
              1.15 !important;
          }

          /*
           * DATOS GENERALES
           */

          .print-data-grid {
            display:
              grid !important;

            grid-template-columns:
              repeat(
                4,
                1fr
              ) !important;

            gap:
              7px 12px !important;
          }

          .print-data-grid strong {
            font-size:
              8.5pt !important;
          }

          .print-data-grid p {
            margin:
              2px 0 0 !important;

            font-size:
              8.5pt !important;
          }

          /*
           * RESUMEN
           */

          .print-summary-grid {
            display:
              grid !important;

            grid-template-columns:
              repeat(
                4,
                1fr
              ) !important;

            gap:
              6px !important;
          }

          .print-summary-grid
            > div {
            padding:
              7px !important;

            border-radius:
              5px !important;

            break-inside:
              avoid !important;
          }

          .print-summary-grid strong {
            font-size:
              8pt !important;
          }

          .print-summary-grid
            p:nth-of-type(1) {
            margin:
              4px 0 2px !important;

            font-size:
              17pt !important;

            line-height:
              1 !important;
          }

          .print-summary-grid
            p:nth-of-type(2) {
            margin:
              0 !important;

            font-size:
              7pt !important;
          }

          /*
           * TABLAS
           */

          .table-wrapper {
            overflow:
              visible !important;

            width:
              100% !important;
          }

          .print-report table {
            width:
              100% !important;

            min-width:
              0 !important;

            border-collapse:
              collapse !important;

            table-layout:
              auto !important;

            font-size:
              8pt !important;
          }

          .print-report thead {
            display:
              table-header-group !important;
          }

          .print-report tr {
            break-inside:
              avoid !important;

            page-break-inside:
              avoid !important;
          }

          .print-report th {
            padding:
              4px 5px !important;

            font-size:
              7.5pt !important;

            font-weight:
              700 !important;

            border-bottom:
              1px solid #9ca3af !important;

            white-space:
              normal !important;
          }

          .print-report td {
            padding:
              4px 5px !important;

            font-size:
              8pt !important;

            border-bottom:
              1px solid #e5e7eb !important;

            vertical-align:
              top !important;
          }

          /*
           * TEXTOS VACÍOS
           */

          .print-section
            > p {
            margin:
              4px 0 !important;

            font-size:
              8.5pt !important;
          }

          /*
           * LINKS
           */

          .print-report a,
          .print-report a:visited {
            color:
              inherit !important;

            text-decoration:
              none !important;
          }

          .print-report
            a[href]::after {
            content:
              none !important;
          }

          /*
           * PIE PROPIO
           */

          .report-footer {
            margin-top:
              12px !important;

            padding-top:
              6px !important;

            border-top:
              1px solid #9ca3af !important;

            font-size:
              7pt !important;

            color:
              #374151 !important;

            break-inside:
              avoid !important;
          }

          .report-footer p {
            margin:
              2px 0 !important;
          }
        }
      `}</style>
    </>
  );
}

/*
 * DATO
 */

function Dato({
  titulo,
  valor,
}: {
  titulo: string;
  valor: string | null;
}) {
  return (
    <div>
      <strong>
        {titulo}
      </strong>

      <p
        style={{
          marginTop: 6,
          marginBottom: 0,
        }}
      >
        {valor || "-"}
      </p>
    </div>
  );
}

/*
 * RESUMEN
 */

function Resumen({
  titulo,
  valor,
  detalle,
}: {
  titulo: string;
  valor: number;
  detalle: string;
}) {
  return (
    <div
      style={{
        border:
          "1px solid #e5e7eb",

        borderRadius: 10,

        padding: 16,
      }}
    >
      <strong>
        {titulo}
      </strong>

      <p
        style={{
          fontSize: 28,
          fontWeight: 700,
          margin:
            "10px 0 4px",
        }}
      >
        {valor}
      </p>

      <p
        style={{
          margin: 0,
          fontSize: 14,
        }}
      >
        {detalle}
      </p>
    </div>
  );
}

/*
 * SECCIÓN
 */

function Seccion({
  titulo,
  enlace,
  textoEnlace,
  children,
}: {
  titulo: string;
  enlace: string;
  textoEnlace: string;
  children: ReactNode;
}) {
  return (
    <div
      className="card print-section"
    >
      <div
        style={{
          display: "flex",
          justifyContent:
            "space-between",
          alignItems:
            "center",
          gap: 16,
          flexWrap: "wrap",
          marginBottom: 16,
        }}
      >
        <h2
          style={{
            margin: 0,
          }}
        >
          {titulo}
        </h2>

        <Link
          className="btn no-print"
          href={enlace}
        >
          {textoEnlace}
        </Link>
      </div>

      {children}
    </div>
  );
}

/*
 * ESTILOS GENERALES
 */

const gridStyle = {
  display: "grid",

  gridTemplateColumns:
    "repeat(auto-fit, minmax(200px, 1fr))",

  gap: 20,
};

const resumenGridStyle = {
  display: "grid",

  gridTemplateColumns:
    "repeat(auto-fit, minmax(200px, 1fr))",

  gap: 16,
};

const tableStyle = {
  width: "100%",

  borderCollapse:
    "collapse" as const,

  minWidth: 650,
};

const thStyle = {
  textAlign:
    "left" as const,

  padding: "12px",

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