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

type Establecimiento = {
  id: string;
  nombre: string;
};

export default function NuevoDocumentoPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;
  const establecimientoId =
    params.establecimientoId as string;

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] =
    useState("certificado");

  const [descripcion, setDescripcion] =
    useState("");

  const [fechaEmision, setFechaEmision] =
    useState("");

  const [
    fechaVencimiento,
    setFechaVencimiento,
  ] = useState("");

  const [estado, setEstado] =
    useState("vigente");

  const [
    observaciones,
    setObservaciones,
  ] = useState("");

  const [archivo, setArchivo] =
    useState<File | null>(null);

  const [cargando, setCargando] =
    useState(true);

  const [guardando, setGuardando] =
    useState(false);

  const [error, setError] =
    useState("");

  useEffect(() => {
    async function cargarEstablecimiento() {
      setCargando(true);
      setError("");

      const supabase = createClient();

      const {
        data,
        error,
      } = await supabase
        .from("establishments")
        .select("id, nombre")
        .eq("id", establecimientoId)
        .eq("client_id", clientId)
        .single();

      if (error) {
        console.error(
          "Error al cargar establecimiento:",
          error
        );

        setError(
          `No se pudo cargar el establecimiento: ${error.message}`
        );

        setCargando(false);
        return;
      }

      setEstablecimiento(data);
      setCargando(false);
    }

    if (
      clientId &&
      establecimientoId
    ) {
      cargarEstablecimiento();
    }
  }, [
    clientId,
    establecimientoId,
  ]);

  function seleccionarArchivo(
    event: ChangeEvent<HTMLInputElement>
  ) {
    setError("");

    const seleccionado =
      event.target.files?.[0] || null;

    if (!seleccionado) {
      setArchivo(null);
      return;
    }

    const tiposPermitidos = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (
      !tiposPermitidos.includes(
        seleccionado.type
      )
    ) {
      setError(
        "El archivo debe ser PDF, JPG, PNG o WEBP."
      );

      event.target.value = "";
      setArchivo(null);
      return;
    }

    const limiteBytes =
      10 * 1024 * 1024;

    if (
      seleccionado.size >
      limiteBytes
    ) {
      setError(
        "El archivo no puede superar los 10 MB."
      );

      event.target.value = "";
      setArchivo(null);
      return;
    }

    setArchivo(seleccionado);
  }

  function limpiarNombreArchivo(
    nombre: string
  ) {
    return nombre
      .normalize("NFD")
      .replace(
        /[\u0300-\u036f]/g,
        ""
      )
      .replace(
        /[^a-zA-Z0-9._-]/g,
        "_"
      );
  }

  async function guardarDocumento(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!titulo.trim()) {
      setError(
        "Ingresá el título del documento."
      );
      return;
    }

    if (!tipo.trim()) {
      setError(
        "Seleccioná el tipo de documento."
      );
      return;
    }

    if (
      fechaEmision &&
      fechaVencimiento &&
      fechaVencimiento <
        fechaEmision
    ) {
      setError(
        "La fecha de vencimiento no puede ser anterior a la fecha de emisión."
      );
      return;
    }

    setGuardando(true);
    setError("");

    const supabase =
      createClient();

    let rutaArchivo:
      | string
      | null = null;

    /*
      1. SUBIR ARCHIVO A STORAGE
    */

    if (archivo) {
      const nombreSeguro =
        limpiarNombreArchivo(
          archivo.name
        );

      const identificador =
        crypto.randomUUID();

      /*
        Estructura dentro del bucket:

        cliente/
          establecimiento/
            UUID-nombre.pdf
      */

      rutaArchivo =
        `${clientId}/` +
        `${establecimientoId}/` +
        `${identificador}-${nombreSeguro}`;

      const {
        error: uploadError,
      } = await supabase.storage
        .from("documentos")
        .upload(
          rutaArchivo,
          archivo,
          {
            cacheControl: "3600",
            upsert: false,
            contentType:
              archivo.type,
          }
        );

      if (uploadError) {
        console.error(
          "Error al subir archivo:",
          uploadError
        );

        setError(
          `No se pudo subir el archivo: ${uploadError.message}`
        );

        setGuardando(false);
        return;
      }
    }

    /*
      2. GUARDAR REGISTRO
         EN documents
    */

    const {
      error: insertError,
    } = await supabase
      .from("documents")
      .insert({
        client_id: clientId,

        establishment_id:
          establecimientoId,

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

        /*
          Como el bucket es privado,
          guardamos la RUTA del archivo,
          no una URL pública.
        */
        archivo_url:
          rutaArchivo,

        observaciones:
          observaciones.trim() ||
          null,
      });

    if (insertError) {
      console.error(
        "Error al guardar documento:",
        insertError
      );

      /*
        Si el archivo se subió pero
        falló el INSERT, lo eliminamos
        para no dejar archivos huérfanos.
      */

      if (rutaArchivo) {
        const {
          error: removeError,
        } =
          await supabase.storage
            .from("documentos")
            .remove([
              rutaArchivo,
            ]);

        if (removeError) {
          console.error(
            "No se pudo limpiar el archivo subido:",
            removeError
          );
        }
      }

      setError(
        `No se pudo guardar el documento: ${insertError.message}`
      );

      setGuardando(false);
      return;
    }

    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/documentacion`
    );

    router.refresh();
  }

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p>Cargando...</p>
          </div>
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
            Nuevo documento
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
          onSubmit={
            guardarDocumento
          }
        >
          {/* TÍTULO */}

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
              placeholder="Ej.: Certificado de medición de puesta a tierra"
              required
              style={inputStyle}
            />
          </div>

          {/* TIPO / ESTADO */}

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
                    event.target.value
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

          {/* DESCRIPCIÓN */}

          <div style={campoStyle}>
            <label htmlFor="descripcion">
              <strong>
                Descripción
              </strong>
            </label>

            <textarea
              id="descripcion"
              value={
                descripcion
              }
              onChange={(event) =>
                setDescripcion(
                  event.target.value
                )
              }
              rows={4}
              placeholder="Descripción del documento"
              style={{
                ...inputStyle,
                resize:
                  "vertical",
                fontFamily:
                  "inherit",
              }}
            />
          </div>

          {/* FECHAS */}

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
                value={
                  fechaEmision
                }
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
                value={
                  fechaVencimiento
                }
                onChange={(event) =>
                  setFechaVencimiento(
                    event.target.value
                  )
                }
                style={inputStyle}
              />
            </div>
          </div>

          {/* OBSERVACIONES */}

          <div style={campoStyle}>
            <label htmlFor="observaciones">
              <strong>
                Observaciones
              </strong>
            </label>

            <textarea
              id="observaciones"
              value={
                observaciones
              }
              onChange={(event) =>
                setObservaciones(
                  event.target.value
                )
              }
              rows={4}
              placeholder="Observaciones adicionales"
              style={{
                ...inputStyle,
                resize:
                  "vertical",
                fontFamily:
                  "inherit",
              }}
            />
          </div>

          {/* ARCHIVO */}

          <div
            style={{
              marginBottom: 20,
              padding: 16,
              border:
                "1px dashed #aaa",
              borderRadius: 8,
            }}
          >
            <label
              htmlFor="archivo"
              style={{
                display: "block",
                marginBottom: 10,
              }}
            >
              <strong>
                Archivo adjunto
              </strong>
            </label>

            <input
              id="archivo"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
              onChange={
                seleccionarArchivo
              }
              disabled={
                guardando
              }
            />

            {archivo && (
              <div
                style={{
                  marginTop: 12,
                }}
              >
                <strong>
                  Archivo seleccionado:
                </strong>

                <p
                  style={{
                    marginTop: 4,
                    marginBottom: 0,
                  }}
                >
                  {archivo.name}
                </p>

                <p
                  style={{
                    marginTop: 4,
                    marginBottom: 0,
                    fontSize: 14,
                  }}
                >
                  {(
                    archivo.size /
                    1024 /
                    1024
                  ).toFixed(2)}{" "}
                  MB
                </p>
              </div>
            )}

            <p
              style={{
                marginTop: 12,
                marginBottom: 0,
                fontSize: 14,
              }}
            >
              Formatos permitidos:
              PDF, JPG, PNG y WEBP.
              Tamaño máximo: 10 MB.
            </p>
          </div>

          {/* ERROR */}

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
                  color:
                    "#dc2626",
                }}
              >
                {error}
              </p>
            </div>
          )}

          {/* BOTONES */}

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
              disabled={
                guardando
              }
              onClick={() =>
                router.push(
                  `/clientes/${clientId}/establecimientos/${establecimientoId}/documentacion`
                )
              }
            >
              Cancelar
            </button>

            <button
              className="btn"
              type="submit"
              disabled={
                guardando
              }
            >
              {guardando
                ? archivo
                  ? "Subiendo y guardando..."
                  : "Guardando..."
                : "Guardar documento"}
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