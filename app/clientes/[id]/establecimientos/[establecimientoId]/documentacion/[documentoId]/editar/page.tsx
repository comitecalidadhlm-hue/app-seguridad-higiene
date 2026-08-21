"use client";

import {
  ChangeEvent,
  FormEvent,
  useEffect,
  useState,
} from "react";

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
};

type Establecimiento = {
  id: string;
  nombre: string;
};

export default function EditarDocumentoPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;
  const establecimientoId = params.establecimientoId as string;
  const documentoId = params.documentoId as string;

  const [documento, setDocumento] =
    useState<Documento | null>(null);

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState("certificado");
  const [descripcion, setDescripcion] = useState("");
  const [fechaEmision, setFechaEmision] = useState("");
  const [fechaVencimiento, setFechaVencimiento] = useState("");
  const [estado, setEstado] = useState<
    "vigente" | "por_vencer" | "vencido" | "archivado"
  >("vigente");

  const [observaciones, setObservaciones] = useState("");
  const [nuevoArchivo, setNuevoArchivo] =
    useState<File | null>(null);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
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
          observaciones
        `)
        .eq("id", documentoId)
        .eq("client_id", clientId)
        .eq("establishment_id", establecimientoId)
        .single();

      if (documentoError) {
        setError(
          `No se pudo cargar el documento: ${documentoError.message}`
        );
        setCargando(false);
        return;
      }

      setDocumento(documentoData);

      setTitulo(documentoData.titulo || "");
      setTipo(documentoData.tipo || "certificado");
      setDescripcion(documentoData.descripcion || "");
      setFechaEmision(documentoData.fecha_emision || "");
      setFechaVencimiento(documentoData.fecha_vencimiento || "");
      setEstado(documentoData.estado);
      setObservaciones(documentoData.observaciones || "");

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

  function seleccionarArchivo(
    event: ChangeEvent<HTMLInputElement>
  ) {
    setError("");

    const archivo =
      event.target.files?.[0] || null;

    if (!archivo) {
      setNuevoArchivo(null);
      return;
    }

    const tiposPermitidos = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!tiposPermitidos.includes(archivo.type)) {
      setError(
        "El archivo debe ser PDF, JPG, PNG o WEBP."
      );

      event.target.value = "";
      setNuevoArchivo(null);
      return;
    }

    const limiteBytes =
      10 * 1024 * 1024;

    if (archivo.size > limiteBytes) {
      setError(
        "El archivo no puede superar los 10 MB."
      );

      event.target.value = "";
      setNuevoArchivo(null);
      return;
    }

    setNuevoArchivo(archivo);
  }

  function limpiarNombreArchivo(nombre: string) {
    return nombre
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9._-]/g, "_");
  }

  async function guardarCambios(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!documento) {
      return;
    }

    if (!titulo.trim()) {
      setError("Ingresá el título del documento.");
      return;
    }

    if (
      fechaEmision &&
      fechaVencimiento &&
      fechaVencimiento < fechaEmision
    ) {
      setError(
        "La fecha de vencimiento no puede ser anterior a la fecha de emisión."
      );
      return;
    }

    setGuardando(true);
    setError("");

    const supabase = createClient();

    let rutaNueva:
      | string
      | null = null;

    /*
      1. SI HAY ARCHIVO NUEVO,
         LO SUBIMOS PRIMERO
    */

    if (nuevoArchivo) {
      const nombreSeguro =
        limpiarNombreArchivo(
          nuevoArchivo.name
        );

      const identificador =
        crypto.randomUUID();

      rutaNueva =
        `${clientId}/` +
        `${establecimientoId}/` +
        `${identificador}-${nombreSeguro}`;

      const {
        error: uploadError,
      } = await supabase.storage
        .from("documentos")
        .upload(
          rutaNueva,
          nuevoArchivo,
          {
            cacheControl: "3600",
            upsert: false,
            contentType:
              nuevoArchivo.type,
          }
        );

      if (uploadError) {
        console.error(
          "Error al subir nuevo archivo:",
          uploadError
        );

        setError(
          `No se pudo subir el nuevo archivo: ${uploadError.message}`
        );

        setGuardando(false);
        return;
      }
    }

    /*
      2. ACTUALIZAMOS EL DOCUMENTO
    */

    const nuevaRutaArchivo =
      rutaNueva ||
      documento.archivo_url;

    const {
      error: updateError,
    } = await supabase
      .from("documents")
      .update({
        titulo:
          titulo.trim(),

        tipo,

        descripcion:
          descripcion.trim() ||
          null,

        fecha_emision:
          fechaEmision ||
          null,

        fecha_vencimiento:
          fechaVencimiento ||
          null,

        estado,

        archivo_url:
          nuevaRutaArchivo,

        observaciones:
          observaciones.trim() ||
          null,
      })
      .eq("id", documento.id)
      .eq("client_id", clientId)
      .eq(
        "establishment_id",
        establecimientoId
      );

    if (updateError) {
      console.error(
        "Error al actualizar documento:",
        updateError
      );

      /*
        Si se subió un archivo nuevo
        pero falló el UPDATE,
        eliminamos el nuevo.
      */

      if (rutaNueva) {
        await supabase.storage
          .from("documentos")
          .remove([rutaNueva]);
      }

      setError(
        `No se pudo actualizar el documento: ${updateError.message}`
      );

      setGuardando(false);
      return;
    }

    /*
      3. SI HUBO REEMPLAZO,
         ELIMINAMOS EL ARCHIVO VIEJO
    */

    if (
      rutaNueva &&
      documento.archivo_url &&
      documento.archivo_url !== rutaNueva
    ) {
      const {
        error: removeError,
      } = await supabase.storage
        .from("documentos")
        .remove([
          documento.archivo_url,
        ]);

      if (removeError) {
        console.error(
          "No se pudo eliminar el archivo anterior:",
          removeError
        );
      }
    }

    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/documentacion/${documentoId}`
    );

    router.refresh();
  }

  function cancelar() {
    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/documentacion/${documentoId}`
    );
  }

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p>Cargando documento...</p>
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
                color: "#dc2626",
              }}
            >
              {error ||
                "No se encontró el documento."}
            </p>
          </div>

          <button
            className="btn"
            type="button"
            onClick={cancelar}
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

  return (
    <>
      <Nav />

      <main className="container">
        <div
          style={{
            marginBottom: 20,
          }}
        >
          <h1
            style={{
              marginBottom: 6,
            }}
          >
            Editar documento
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

        <form
          className="card"
          onSubmit={guardarCambios}
        >
          <div style={campoStyle}>
            <label htmlFor="titulo">
              <strong>
                Título *
              </strong>
            </label>

            <input
              id="titulo"
              type="text"
              value={titulo}
              onChange={(event) =>
                setTitulo(
                  event.target.value
                )
              }
              required
              style={inputStyle}
            />
          </div>

          <div style={filaStyle}>
            <div style={campoStyle}>
              <label htmlFor="tipo">
                <strong>
                  Tipo *
                </strong>
              </label>

              <select
                id="tipo"
                value={tipo}
                onChange={(event) =>
                  setTipo(
                    event.target.value
                  )
                }
                style={inputStyle}
              >
                <option value="certificado">
                  Certificado
                </option>

                <option value="habilitacion">
                  Habilitación
                </option>

                <option value="estudio">
                  Estudio
                </option>

                <option value="plano">
                  Plano
                </option>

                <option value="protocolo">
                  Protocolo
                </option>

                <option value="constancia">
                  Constancia
                </option>

                <option value="otro">
                  Otro
                </option>
              </select>
            </div>

            <div style={campoStyle}>
              <label htmlFor="estado">
                <strong>
                  Estado *
                </strong>
              </label>

              <select
                id="estado"
                value={estado}
                onChange={(event) =>
                  setEstado(
                    event.target
                      .value as Documento["estado"]
                  )
                }
                style={inputStyle}
              >
                <option value="vigente">
                  Vigente
                </option>

                <option value="por_vencer">
                  Por vencer
                </option>

                <option value="vencido">
                  Vencido
                </option>

                <option value="archivado">
                  Archivado
                </option>
              </select>
            </div>
          </div>

          <div style={campoStyle}>
            <label htmlFor="descripcion">
              <strong>
                Descripción
              </strong>
            </label>

            <textarea
              id="descripcion"
              value={descripcion}
              onChange={(event) =>
                setDescripcion(
                  event.target.value
                )
              }
              rows={4}
              style={{
                ...inputStyle,
                resize: "vertical",
                fontFamily: "inherit",
              }}
            />
          </div>

          <div style={filaStyle}>
            <div style={campoStyle}>
              <label htmlFor="fechaEmision">
                <strong>
                  Fecha de emisión
                </strong>
              </label>

              <input
                id="fechaEmision"
                type="date"
                value={fechaEmision}
                onChange={(event) =>
                  setFechaEmision(
                    event.target.value
                  )
                }
                style={inputStyle}
              />
            </div>

            <div style={campoStyle}>
              <label htmlFor="fechaVencimiento">
                <strong>
                  Fecha de vencimiento
                </strong>
              </label>

              <input
                id="fechaVencimiento"
                type="date"
                value={fechaVencimiento}
                onChange={(event) =>
                  setFechaVencimiento(
                    event.target.value
                  )
                }
                style={inputStyle}
              />
            </div>
          </div>

          <div style={campoStyle}>
            <label htmlFor="observaciones">
              <strong>
                Observaciones
              </strong>
            </label>

            <textarea
              id="observaciones"
              value={observaciones}
              onChange={(event) =>
                setObservaciones(
                  event.target.value
                )
              }
              rows={4}
              style={{
                ...inputStyle,
                resize: "vertical",
                fontFamily: "inherit",
              }}
            />
          </div>

          <div
            style={{
              marginBottom: 20,
              padding: 16,
              border:
                "1px dashed #aaa",
              borderRadius: 8,
            }}
          >
            <strong>
              Archivo adjunto
            </strong>

            <p
              style={{
                marginTop: 8,
              }}
            >
              {documento.archivo_url
                ? "Actualmente hay un archivo adjunto."
                : "Actualmente no hay archivo adjunto."}
            </p>

            <label
              htmlFor="archivo"
              style={{
                display: "block",
                marginBottom: 8,
              }}
            >
              <strong>
                Reemplazar archivo
              </strong>
            </label>

            <input
              id="archivo"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
              onChange={
                seleccionarArchivo
              }
              disabled={guardando}
            />

            {nuevoArchivo && (
              <div
                style={{
                  marginTop: 10,
                }}
              >
                <p
                  style={{
                    margin: 0,
                  }}
                >
                  Nuevo archivo:
                  {" "}
                  <strong>
                    {nuevoArchivo.name}
                  </strong>
                </p>

                <p
                  style={{
                    marginTop: 4,
                    marginBottom: 0,
                    fontSize: 14,
                  }}
                >
                  {(
                    nuevoArchivo.size /
                    1024 /
                    1024
                  ).toFixed(2)}{" "}
                  MB
                </p>
              </div>
            )}
          </div>

          {error && (
            <div
              style={{
                marginBottom: 20,
                padding: 12,
                border:
                  "1px solid #dc2626",
                borderRadius: 8,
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
              disabled={guardando}
              onClick={cancelar}
            >
              Cancelar
            </button>

            <button
              className="btn"
              type="submit"
              disabled={guardando}
            >
              {guardando
                ? nuevoArchivo
                  ? "Subiendo y guardando..."
                  : "Guardando..."
                : "Guardar cambios"}
            </button>
          </div>
        </form>
      </main>
    </>
  );
}

const filaStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(240px, 1fr))",
  gap: 16,
};

const campoStyle = {
  display: "flex",
  flexDirection:
    "column" as const,
  gap: 8,
  marginBottom: 20,
};

const inputStyle = {
  width: "100%",
  boxSizing:
    "border-box" as const,
  padding: "10px 12px",
  border:
    "1px solid #ccc",
  borderRadius: 8,
  fontSize: 16,
  backgroundColor:
    "#fff",
};