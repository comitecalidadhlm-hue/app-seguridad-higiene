"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Documento = {
  id: string;
  client_id: string;
  establishment_id: string;
  titulo: string;
  tipo: string;
  descripcion: string | null;
  fecha_emision: string | null;
  fecha_vencimiento: string | null;
  estado: "vigente" | "por_vencer" | "vencido" | "archivado";
  archivo_url: string | null;
  observaciones: string | null;
  created_at: string;
};

type Establecimiento = {
  id: string;
  nombre: string;
};

export default function DocumentacionPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;
  const establecimientoId = params.establecimientoId as string;

  const [documentos, setDocumentos] = useState<Documento[]>([]);
  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function cargarDatos() {
      setCargando(true);
      setError("");

      const supabase = createClient();

      // Cargar establecimiento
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
          `No se pudo cargar el establecimiento: ${establecimientoError.message}`
        );

        setCargando(false);
        return;
      }

      setEstablecimiento(establecimientoData);

      // Cargar documentos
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
          descripcion,
          fecha_emision,
          fecha_vencimiento,
          estado,
          archivo_url,
          observaciones,
          created_at
        `)
        .eq("client_id", clientId)
        .eq("establishment_id", establecimientoId)
        .order("fecha_vencimiento", {
          ascending: true,
          nullsFirst: false,
        });

      if (documentosError) {
        console.error(
          "Error al cargar documentos:",
          documentosError
        );

        setError(
          `No se pudo cargar la documentación: ${documentosError.message}`
        );

        setCargando(false);
        return;
      }

      setDocumentos(documentosData || []);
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

  /*
   * ESTADO AUTOMÁTICO DEL DOCUMENTO
   *
   * Archivado:
   *   respeta el estado manual.
   *
   * Vencido:
   *   fecha anterior a hoy.
   *
   * Por vencer:
   *   vence hoy o dentro de los próximos 30 días.
   *
   * Vigente:
   *   faltan más de 30 días.
   */
  function calcularEstadoDocumento(
    fechaVencimiento: string | null,
    estadoGuardado: Documento["estado"]
  ) {
    if (estadoGuardado === "archivado") {
      return "Archivado";
    }

    // Si no tiene vencimiento, lo consideramos vigente.
    if (!fechaVencimiento) {
      return "Vigente";
    }

    const hoy = new Date();

    hoy.setHours(0, 0, 0, 0);

    const vencimiento = new Date(
      `${fechaVencimiento}T00:00:00`
    );

    const diferenciaMilisegundos =
      vencimiento.getTime() - hoy.getTime();

    const diferenciaDias = Math.ceil(
      diferenciaMilisegundos /
        (1000 * 60 * 60 * 24)
    );

    if (diferenciaDias < 0) {
      return "Vencido";
    }

    if (diferenciaDias <= 30) {
      return "Por vencer";
    }

    return "Vigente";
  }

  function estiloEstado(
    fechaVencimiento: string | null,
    estadoGuardado: Documento["estado"]
  ) {
    const estado = calcularEstadoDocumento(
      fechaVencimiento,
      estadoGuardado
    );

    if (estado === "Vencido") {
      return {
        color: "#b91c1c",
        fontWeight: 700,
      };
    }

    if (estado === "Por vencer") {
      return {
        color: "#b45309",
        fontWeight: 700,
      };
    }

    if (estado === "Archivado") {
      return {
        color: "#6b7280",
        fontWeight: 600,
      };
    }

    return {
      color: "#166534",
      fontWeight: 600,
    };
  }

  function volver() {
    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}`
    );
  }

  function nuevoDocumento() {
    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/documentacion/nueva`
    );
  }

  function verDocumento(documentoId: string) {
    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/documentacion/${documentoId}`
    );
  }

  return (
    <>
      <Nav />

      <main className="container">
        {/* ENCABEZADO */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 20,
            flexWrap: "wrap",
            marginBottom: 20,
          }}
        >
          <div>
            <h1
              style={{
                marginBottom: 6,
              }}
            >
              Documentación
            </h1>

            <p
              style={{
                margin: 0,
              }}
            >
              {establecimiento?.nombre ||
                "Establecimiento"}
            </p>
          </div>

          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <button
              className="btn"
              type="button"
              onClick={volver}
            >
              Volver
            </button>

            <button
              className="btn"
              type="button"
              onClick={nuevoDocumento}
            >
              Nuevo documento
            </button>
          </div>
        </div>

        {/* ERROR */}
        {error && (
          <div
            className="card"
            style={{
              marginBottom: 20,
              border: "1px solid #dc2626",
            }}
          >
            <p
              style={{
                margin: 0,
                color: "#dc2626",
              }}
            >
              {error}
            </p>
          </div>
        )}

        {/* CARGANDO */}
        {cargando && (
          <div className="card">
            <p
              style={{
                margin: 0,
              }}
            >
              Cargando documentación...
            </p>
          </div>
        )}

        {/* SIN DOCUMENTOS */}
        {!cargando &&
          !error &&
          documentos.length === 0 && (
            <div className="card">
              <p
                style={{
                  margin: 0,
                }}
              >
                Todavía no hay documentación cargada
                para este establecimiento.
              </p>
            </div>
          )}

        {/* LISTADO */}
        {!cargando &&
          !error &&
          documentos.length > 0 && (
            <div className="card">
              <div
                style={{
                  overflowX: "auto",
                }}
              >
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    minWidth: 800,
                  }}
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
                        Emisión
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
                    {documentos.map(
                      (documento) => {
                        const estadoCalculado =
                          calcularEstadoDocumento(
                            documento.fecha_vencimiento,
                            documento.estado
                          );

                        return (
                          <tr key={documento.id}>
                            <td style={tdStyle}>
                              <div
                                style={{
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: 4,
                                }}
                              >
                                <strong>
                                  {documento.titulo}
                                </strong>

                                {documento.descripcion && (
                                  <span
                                    style={{
                                      fontSize: 14,
                                    }}
                                  >
                                    {documento.descripcion}
                                  </span>
                                )}
                              </div>
                            </td>

                            <td style={tdStyle}>
                              {documento.tipo}
                            </td>

                            <td style={tdStyle}>
                              {formatearFecha(
                                documento.fecha_emision
                              )}
                            </td>

                            <td style={tdStyle}>
                              {formatearFecha(
                                documento.fecha_vencimiento
                              )}
                            </td>

                            <td style={tdStyle}>
                              <span
                                style={estiloEstado(
                                  documento.fecha_vencimiento,
                                  documento.estado
                                )}
                              >
                                {estadoCalculado}
                              </span>
                            </td>

                            <td style={tdStyle}>
                              <button
                                className="btn"
                                type="button"
                                onClick={() =>
                                  verDocumento(
                                    documento.id
                                  )
                                }
                              >
                                Ver
                              </button>
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
      </main>
    </>
  );
}

const thStyle = {
  textAlign: "left" as const,
  padding: "12px",
  borderBottom: "1px solid #d1d5db",
  whiteSpace: "nowrap" as const,
};

const tdStyle = {
  padding: "12px",
  borderBottom: "1px solid #e5e7eb",
  verticalAlign: "top" as const,
};