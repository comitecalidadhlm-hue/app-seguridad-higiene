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
import { clasificarAlerta, obtenerFechaActual, prioridadAlerta, describirVencimiento, type ReglaAlerta, type ResultadoAlerta } from "@/lib/alertas";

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

  const [reglas, setReglas] = useState<ReglaAlerta[]>([]);
  const [errorReglas, setErrorReglas] = useState("");
  const [hoy, setHoy] = useState(obtenerFechaActual);

  const [centroAbierto, setCentroAbierto] = useState(false);
  const [filtroAlerta, setFiltroAlerta] = useState("todas");

  const [error, setError] =
    useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setHoy(obtenerFechaActual()), 60000);
    return () => window.clearInterval(timer);
  }, []);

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

      const { data: reglasData, error: reglasError } = await supabase
        .from("configuracion_alertas")
        .select("categoria,dias_preventiva,dias_prioritaria,habilitada,mostrar_dashboard");
      if (reglasError || !reglasData || reglasData.length !== 7) {
        setErrorReglas("No se pudieron cargar todas las reglas de alertas. Se utilizan valores predeterminados para las reglas faltantes.");
      }
      if (!reglasError && reglasData) setReglas(reglasData as ReglaAlerta[]);
      setCargando(false);
    }

    cargarDashboard();
  }, []);

  /*
   * FECHAS
   */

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

  function alertaDocumento(documento: Documento) {
    return clasificarAlerta({ categoria: "documentacion", fecha: documento.fecha_vencimiento, resuelta: documento.estado === "archivado", reglas, hoy });
  }
  function alertaActividad(actividad: Actividad) {
    return clasificarAlerta({ categoria: "actividades", fecha: actividad.fecha_vencimiento, resuelta: actividad.estado === "finalizada", reglas, hoy });
  }
  function alertaVisita(visita: Visita) {
    return clasificarAlerta({ categoria: "inspecciones", fecha: visita.fecha_programada, resuelta: visita.cerrada || Boolean(visita.fecha_inicio), reglas, hoy });
  }
  function ordenar(a: ResultadoAlerta, b: ResultadoAlerta) {
    return prioridadAlerta(a.estado) - prioridadAlerta(b.estado) || (a.diasRestantes ?? Infinity) - (b.diasRestantes ?? Infinity);
  }
  const actividadesPendientes = actividades.filter(a => a.estado !== "finalizada").sort((a,b) => ordenar(alertaActividad(a), alertaActividad(b)));
  const actividadesVencidas = actividadesPendientes.filter(a => alertaActividad(a).estado === "vencida");
  const documentosPorVencer = documentos.filter(d => { const r = alertaDocumento(d); return r.mostrarDashboard && (r.estado === "preventiva" || r.estado === "prioritaria"); });
  const documentosVencidos = documentos.filter(d => alertaDocumento(d).estado === "vencida");
  const documentosAtencion = [...documentosVencidos, ...documentosPorVencer].sort((a,b) => ordenar(alertaDocumento(a), alertaDocumento(b)));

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

  const visitasPendientes = visitas.filter(v => !v.cerrada).sort((a,b) => ordenar(alertaVisita(a), alertaVisita(b)));

  const avisos = [
    ...documentos.map(d => ({ clave: `doc-${d.id}`, titulo: d.titulo, categoria: "Documentación", resultado: alertaDocumento(d), href: `/clientes/${d.client_id}/establecimientos/${d.establishment_id}/documentacion/${d.id}` })),
    ...actividades.map(a => ({ clave: `act-${a.id}`, titulo: a.titulo, categoria: "Actividades", resultado: alertaActividad(a), href: `/clientes/${a.client_id}/establecimientos/${a.establishment_id}/actividades/${a.id}` })),
    ...visitas.map(v => ({ clave: `vis-${v.id}`, titulo: v.motivo || "Visita técnica", categoria: "Inspecciones", resultado: alertaVisita(v), href: `/clientes/${v.client_id}/establecimientos/${v.establishment_id}/visitas/${v.id}` })),
  ].filter(a => a.resultado.mostrarDashboard)
   .sort((a,b) => ordenar(a.resultado,b.resultado));
  const avisosFiltrados = avisos.filter(a => filtroAlerta === "todas" || a.resultado.estado === filtroAlerta);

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

        <div style={{ position: "relative", display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
          <button type="button" className="btn" aria-expanded={centroAbierto} aria-controls="centro-alertas" onClick={() => setCentroAbierto(v => !v)}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
            <span style={{marginLeft: 8}}>Alertas ({avisos.length})</span>
          </button>
          {centroAbierto && <section id="centro-alertas" className="card" aria-label="Centro de alertas" style={{position:"absolute", top:"calc(100% + 8px)", right:0, width:"min(420px, 100%)", zIndex:50, boxShadow:"var(--shadow-md)"}} onKeyDown={e => {if(e.key === "Escape") setCentroAbierto(false);}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
              <h2 style={{margin:0,fontSize:20}}>Centro de alertas</h2>
              <button type="button" onClick={() => setCentroAbierto(false)} aria-label="Cerrar alertas" style={{background:"transparent",border:0,cursor:"pointer",fontSize:22,color:"var(--text)"}}>×</button>
            </div>
            {(error || errorReglas) && <p role="status" style={{color:"#92400e",fontSize:13}}>Información parcial o reglas predeterminadas. Revisá los avisos del dashboard.</p>}
            <label htmlFor="filtro-centro-alertas" style={{fontSize:13}}>Estado</label>
            <select id="filtro-centro-alertas" className="input" value={filtroAlerta} onChange={e => setFiltroAlerta(e.target.value)}>
              <option value="todas">Todas ({avisos.length})</option>
              {(["vencida","prioritaria","preventiva"] as const).map(estado => <option key={estado} value={estado}>{estado.charAt(0).toUpperCase()+estado.slice(1)} ({avisos.filter(a=>a.resultado.estado===estado).length})</option>)}
            </select>
            <div style={{maxHeight:360,overflowY:"auto"}}>
              {avisosFiltrados.length === 0 && <p>No hay avisos para este filtro.</p>}
              {avisosFiltrados.map(a => <Link key={a.clave} href={a.href} onClick={() => setCentroAbierto(false)} style={{display:"block",padding:"12px 8px",borderBottom:"1px solid var(--border)"}}>
                <strong>{a.titulo}</strong>
                <div style={{fontSize:12,color:"var(--text-soft)",margin:"5px 0"}}>{a.categoria} · {describirVencimiento(a.resultado.diasRestantes)}</div>
                <span style={{color:a.resultado.color,background:a.resultado.fondo,padding:"3px 7px",borderRadius:5,fontSize:12}}>{a.resultado.etiqueta}</span>
              </Link>)}
            </div>
            <p style={{fontSize:12,color:"var(--text-soft)",marginBottom:0}}>Los avisos ocultos no eliminan las obligaciones vencidas del dashboard.</p>
          </section>}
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

        {errorReglas && <p role="alert" style={{color:"#92400e"}}>{errorReglas}</p>}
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
                        const alerta = alertaDocumento(documento);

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
                              <EtiquetaAlerta resultado={alerta} base="Vigente" />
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
                        const alerta = alertaActividad(actividad);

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
                              <EtiquetaAlerta resultado={alerta} base="Pendiente" />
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
                            {visita.fecha_inicio ? "En curso" : <EtiquetaAlerta resultado={alertaVisita(visita)} base="Pendiente" />}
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
function EtiquetaAlerta({ resultado, base }: { resultado: ResultadoAlerta; base: string }) {
  const visible = resultado.estado === "vencida" || resultado.mostrarDashboard;
  if (!visible) return <span>{base}</span>;
  return <span title={describirVencimiento(resultado.diasRestantes)} style={{color: resultado.color, background: resultado.fondo, borderRadius: 6, padding: "4px 8px", fontWeight: 700}}>{resultado.etiqueta}</span>;
}
