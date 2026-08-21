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

export default function DetalleDocumentoPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;
  const establecimientoId =
    params.establecimientoId as string;
  const documentoId =
    params.documentoId as string;

  const [documento, setDocumento] =
    useState<Documento | null>(null);

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [cargando, setCargando] = useState(true);
  const [abriendoArchivo, setAbriendoArchivo] =
    useState(false);
  const [eliminando, setEliminando] =
    useState(false);
  const [error, setError] =
    useState("");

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

      setEstablecimiento(
        establecimientoData
      );

      const {
        data: documentoData,
        error: documentoError,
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
        .eq("id", documentoId)
        .eq("client_id", clientId)
        .eq(
          "establishment_id",
          establecimientoId
        )
        .single();

      if (documentoError) {
        setError(
          `No se pudo cargar el documento: ${documentoError.message}`
        );

        setCargando(false);
        return;
      }

      setDocumento(documentoData);
      setCargando(false);
    }

    if (
      clientId &&
      establecimientoId &&
      documentoId
    ) {
      cargarDatos();
    }
  }, [
    clientId,
    establecimientoId,
    documentoId,
  ]);

  function formatearFecha(
    fecha: string | null
  ) {
    if (!fecha) {
      return "-";
    }

    return new Date(
      `${fecha}T00:00:00`
    ).toLocaleDateString("es-AR");
  }

  function calcularEstadoDocumento(
    fechaVencimiento: string | null,
    estadoGuardado: Documento["estado"]
  ) {
    if (estadoGuardado === "archivado") {
      return "Archivado";
    }

    if (!fechaVencimiento) {
      return "Vigente";
    }

    const hoy = new Date();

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

    const diferenciaMilisegundos =
      vencimiento.getTime() -
      hoy.getTime();

    const diferenciaDias =
      Math.ceil(
        diferenciaMilisegundos /
          (1000 *
            60 *
            60 *
            24)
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
    estadoCalculado: string
  ) {
    if (
      estadoCalculado ===
      "Vencido"
    ) {
      return {
        color: "#b91c1c",
        fontWeight: 700,
      };
    }

    if (
      estadoCalculado ===
      "Por vencer"
    ) {
      return {
        color: "#b45309",
        fontWeight: 700,
      };
    }

    if (
      estadoCalculado ===
      "Archivado"
    ) {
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

  async function abrirArchivo() {
    if (!documento?.archivo_url) {
      return;
    }

    setAbriendoArchivo(true);
    setError("");

    const supabase =
      createClient();

    const {
      data,
      error: signedUrlError,
    } = await supabase.storage
      .from("documentos")
      .createSignedUrl(
        documento.archivo_url,
        60 * 5
      );

    if (signedUrlError) {
      setError(
        `No se pudo abrir el archivo: ${signedUrlError.message}`
      );

      setAbriendoArchivo(false);
      return;
    }

    if (!data?.signedUrl) {
      setError(
        "No se pudo generar el enlace temporal del archivo."
      );

      setAbriendoArchivo(false);
      return;
    }

    window.open(
      data.signedUrl,
      "_blank",
      "noopener,noreferrer"
    );

    setAbriendoArchivo(false);
  }

  async function eliminarDocumento() {
    if (!documento || eliminando) {
      return;
    }

    const confirmar =
      window.confirm(
        `¿Seguro que querés eliminar "${documento.titulo}"?\n\nEsta acción eliminará también el archivo adjunto y no se puede deshacer.`
      );

    if (!confirmar) {
      return;
    }

    setEliminando(true);
    setError("");

    const supabase =
      createClient();

    if (documento.archivo_url) {
      const {
        error: storageError,
      } = await supabase.storage
        .from("documentos")
        .remove([
          documento.archivo_url,
        ]);

      if (storageError) {
        setError(
          `No se pudo eliminar el archivo adjunto: ${storageError.message}`
        );

        setEliminando(false);
        return;
      }
    }

    const {
      error: deleteError,
    } = await supabase
      .from("documents")
      .delete()
      .eq("id", documento.id)
      .eq("client_id", clientId)
      .eq(
        "establishment_id",
        establecimientoId
      );

    if (deleteError) {
      setError(
        `El archivo se eliminó, pero no se pudo eliminar el registro: ${deleteError.message}`
      );

      setEliminando(false);
      return;
    }

    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/documentacion`
    );

    router.refresh();
  }

  function volver() {
    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/documentacion`
    );
  }

  function editar() {
    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/documentacion/${documentoId}/editar`
    );
  }

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p>
              Cargando documento...
            </p>
          </div>
        </main>
      </>
    );
  }

  if (!documento) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p
              style={{
                color: error
                  ? "#dc2626"
                  : undefined,
              }}
            >
              {error ||
                "No se encontró el documento."}
            </p>
          </div>

          <button
            className="btn"
            type="button"
            onClick={volver}
            style={{
              marginTop: 20,
            }}
          >
            Volver
          </button>
        </main>
      </>
    );
  }

  const estadoCalculado =
    calcularEstadoDocumento(
      documento.fecha_vencimiento,
      documento.estado
    );

  return (
    <>
      <Nav />

      <main className="container">
        <div
          style={{
            display: "flex",
            justifyContent:
              "space-between",
            alignItems:
              "flex-start",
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
              Detalle del documento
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
              disabled={
                eliminando
              }
            >
              Volver
            </button>

            <button
              className="btn"
              type="button"
              onClick={editar}
              disabled={
                eliminando
              }
            >
              Editar
            </button>

            <button
              className="btn"
              type="button"
              onClick={
                eliminarDocumento
              }
              disabled={
                eliminando
              }
              style={{
                backgroundColor:
                  "#b91c1c",
              }}
            >
              {eliminando
                ? "Eliminando..."
                : "Eliminar"}
            </button>
          </div>
        </div>

        {error && (
          <div
            className="card"
            style={{
              marginBottom: 20,
              border:
                "1px solid #dc2626",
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

        <div className="card">
          <div style={filaStyle}>
            <div style={campoStyle}>
              <strong>
                Título
              </strong>

              <span>
                {documento.titulo}
              </span>
            </div>

            <div style={campoStyle}>
              <strong>
                Estado
              </strong>

              <span
                style={estiloEstado(
                  estadoCalculado
                )}
              >
                {estadoCalculado}
              </span>
            </div>
          </div>

          <div
            style={
              separadorStyle
            }
          />

          <div style={filaStyle}>
            <div style={campoStyle}>
              <strong>
                Tipo
              </strong>

              <span>
                {documento.tipo}
              </span>
            </div>

            <div style={campoStyle}>
              <strong>
                Fecha de emisión
              </strong>

              <span>
                {formatearFecha(
                  documento.fecha_emision
                )}
              </span>
            </div>

            <div style={campoStyle}>
              <strong>
                Fecha de vencimiento
              </strong>

              <span>
                {formatearFecha(
                  documento.fecha_vencimiento
                )}
              </span>
            </div>
          </div>

          <div
            style={
              separadorStyle
            }
          />

          <div style={campoStyle}>
            <strong>
              Descripción
            </strong>

            <span
              style={{
                whiteSpace:
                  "pre-wrap",
              }}
            >
              {documento.descripcion ||
                "-"}
            </span>
          </div>

          <div
            style={
              separadorStyle
            }
          />

          <div style={campoStyle}>
            <strong>
              Observaciones
            </strong>

            <span
              style={{
                whiteSpace:
                  "pre-wrap",
              }}
            >
              {documento.observaciones ||
                "-"}
            </span>
          </div>

          <div
            style={
              separadorStyle
            }
          />

          <div style={campoStyle}>
            <strong>
              Archivo adjunto
            </strong>

            {documento.archivo_url ? (
              <button
                className="btn"
                type="button"
                onClick={
                  abrirArchivo
                }
                disabled={
                  abriendoArchivo ||
                  eliminando
                }
                style={{
                  alignSelf:
                    "flex-start",
                }}
              >
                {abriendoArchivo
                  ? "Abriendo..."
                  : "Abrir archivo"}
              </button>
            ) : (
              <span>
                Sin archivo adjunto.
              </span>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

const filaStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 24,
};

const campoStyle = {
  display: "flex",
  flexDirection:
    "column" as const,
  gap: 6,
};

const separadorStyle = {
  height: 1,
  background:
    "#e5e7eb",
  margin:
    "20px 0",
};