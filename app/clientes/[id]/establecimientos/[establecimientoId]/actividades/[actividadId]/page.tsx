"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Actividad = {
  id: string;
  client_id: string;
  establishment_id: string | null;
  titulo: string;
  descripcion: string | null;
  estado: "pendiente" | "activa" | "finalizada";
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

type Responsable = {
  id: string;
  nombre: string;
  apellido: string | null;
};

export default function DetalleActividadPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;
  const establecimientoId = params.establecimientoId as string;
  const actividadId = params.actividadId as string;

  const [actividad, setActividad] =
    useState<Actividad | null>(null);

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [responsable, setResponsable] =
    useState<Responsable | null>(null);

  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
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
        data: actividadData,
        error: actividadError,
      } = await supabase
        .from("activities")
        .select(`
          id,
          client_id,
          establishment_id,
          titulo,
          descripcion,
          estado,
          prioridad,
          responsable_id,
          fecha_inicio,
          fecha_vencimiento,
          fecha_finalizacion
        `)
        .eq("id", actividadId)
        .eq("client_id", clientId)
        .eq("establishment_id", establecimientoId)
        .single();

      if (actividadError) {
        setError(
          `No se pudo cargar la actividad: ${actividadError.message}`
        );

        setCargando(false);
        return;
      }

      setActividad(actividadData);

      if (actividadData.responsable_id) {
        const {
          data: responsableData,
          error: responsableError,
        } = await supabase
          .from("profiles")
          .select("id, nombre, apellido")
          .eq("id", actividadData.responsable_id)
          .single();

        if (!responsableError) {
          setResponsable(responsableData);
        }
      }

      setCargando(false);
    }

    if (
      clientId &&
      establecimientoId &&
      actividadId
    ) {
      cargarDatos();
    }
  }, [
    clientId,
    establecimientoId,
    actividadId,
  ]);

  function formatearFecha(fecha: string | null) {
    if (!fecha) {
      return "-";
    }

    return new Date(
      `${fecha}T00:00:00`
    ).toLocaleDateString("es-AR");
  }

  function obtenerFechaHoyLocal() {
    const ahora = new Date();

    const anio = ahora.getFullYear();

    const mes = String(
      ahora.getMonth() + 1
    ).padStart(2, "0");

    const dia = String(
      ahora.getDate()
    ).padStart(2, "0");

    return `${anio}-${mes}-${dia}`;
  }

  async function iniciarActividad() {
    if (!actividad) {
      return;
    }

    if (actividad.estado !== "pendiente") {
      return;
    }

    setProcesando(true);
    setError("");

    const supabase = createClient();

    const hoy = obtenerFechaHoyLocal();

    /*
      Si la actividad ya tenía una fecha de inicio
      programada futura, respetamos esa fecha.
      No la reemplazamos automáticamente por hoy.
    */

    const fechaInicio =
      actividad.fecha_inicio || hoy;

    const { error: updateError } = await supabase
      .from("activities")
      .update({
        estado: "activa",
        fecha_inicio: fechaInicio,
      })
      .eq("id", actividad.id)
      .eq("client_id", clientId)
      .eq(
        "establishment_id",
        establecimientoId
      );

    if (updateError) {
      setError(
        `No se pudo iniciar la actividad: ${updateError.message}`
      );

      setProcesando(false);
      return;
    }

    setActividad({
      ...actividad,
      estado: "activa",
      fecha_inicio: fechaInicio,
    });

    setProcesando(false);
  }

  async function finalizarActividad() {
    if (!actividad) {
      return;
    }

    if (actividad.estado !== "activa") {
      return;
    }

    setProcesando(true);
    setError("");

    const hoy = obtenerFechaHoyLocal();

    /*
      VALIDACIÓN:
      No permitimos finalizar una actividad
      antes de su fecha de inicio.
    */

    if (
      actividad.fecha_inicio &&
      hoy < actividad.fecha_inicio
    ) {
      setError(
        `No se puede finalizar la actividad antes de su fecha de inicio (${formatearFecha(
          actividad.fecha_inicio
        )}).`
      );

      setProcesando(false);
      return;
    }

    const supabase = createClient();

    const { error: updateError } = await supabase
      .from("activities")
      .update({
        estado: "finalizada",
        fecha_finalizacion: hoy,
      })
      .eq("id", actividad.id)
      .eq("client_id", clientId)
      .eq(
        "establishment_id",
        establecimientoId
      );

    if (updateError) {
      setError(
        `No se pudo finalizar la actividad: ${updateError.message}`
      );

      setProcesando(false);
      return;
    }

    setActividad({
      ...actividad,
      estado: "finalizada",
      fecha_finalizacion: hoy,
    });

    setProcesando(false);
  }

  function volver() {
    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/actividades`
    );
  }

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p>Cargando actividad...</p>
          </div>
        </main>
      </>
    );
  }

  if (!actividad) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p>
              {error ||
                "No se encontró la actividad."}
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

  const nombreResponsable = responsable
    ? `${responsable.nombre}${
        responsable.apellido
          ? ` ${responsable.apellido}`
          : ""
      }`
    : "Sin responsable asignado";

  return (
    <>
      <Nav />

      <main className="container">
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
              Detalle de actividad
            </h1>

            <p
              style={{
                margin: 0,
              }}
            >
              {establecimiento?.nombre}
            </p>
          </div>

          <button
            className="btn"
            type="button"
            onClick={volver}
          >
            Volver
          </button>
        </div>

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

        <div className="card">
          <div style={filaStyle}>
            <div style={campoStyle}>
              <strong>Actividad</strong>

              <span>
                {actividad.titulo}
              </span>
            </div>

            <div style={campoStyle}>
              <strong>Estado</strong>

              <span>
                {actividad.estado}
              </span>
            </div>
          </div>

          <div style={separadorStyle} />

          <div style={filaStyle}>
            <div style={campoStyle}>
              <strong>Prioridad</strong>

              <span>
                {actividad.prioridad ||
                  "-"}
              </span>
            </div>

            <div style={campoStyle}>
              <strong>Responsable</strong>

              <span>
                {nombreResponsable}
              </span>
            </div>
          </div>

          <div style={separadorStyle} />

          <div style={campoStyle}>
            <strong>Descripción</strong>

            <span
              style={{
                whiteSpace: "pre-wrap",
              }}
            >
              {actividad.descripcion ||
                "-"}
            </span>
          </div>

          <div style={separadorStyle} />

          <div style={filaStyle}>
            <div style={campoStyle}>
              <strong>Inicio</strong>

              <span>
                {formatearFecha(
                  actividad.fecha_inicio
                )}
              </span>
            </div>

            <div style={campoStyle}>
              <strong>
                Vencimiento
              </strong>

              <span>
                {formatearFecha(
                  actividad.fecha_vencimiento
                )}
              </span>
            </div>

            <div style={campoStyle}>
              <strong>
                Finalización
              </strong>

              <span>
                {formatearFecha(
                  actividad.fecha_finalizacion
                )}
              </span>
            </div>
          </div>

          {actividad.estado ===
            "pendiente" && (
            <>
              <div
                style={separadorStyle}
              />

              <div
                style={{
                  display: "flex",
                  justifyContent:
                    "flex-end",
                }}
              >
                <button
                  className="btn"
                  type="button"
                  disabled={procesando}
                  onClick={
                    iniciarActividad
                  }
                >
                  {procesando
                    ? "Iniciando..."
                    : "Iniciar actividad"}
                </button>
              </div>
            </>
          )}

          {actividad.estado ===
            "activa" && (
            <>
              <div
                style={separadorStyle}
              />

              <div
                style={{
                  display: "flex",
                  justifyContent:
                    "flex-end",
                }}
              >
                <button
                  className="btn"
                  type="button"
                  disabled={procesando}
                  onClick={
                    finalizarActividad
                  }
                >
                  {procesando
                    ? "Finalizando..."
                    : "Finalizar actividad"}
                </button>
              </div>
            </>
          )}

          {actividad.estado ===
            "finalizada" && (
            <>
              <div
                style={separadorStyle}
              />

              <div
                style={{
                  display: "flex",
                  justifyContent:
                    "flex-end",
                }}
              >
                <strong>
                  Actividad finalizada
                </strong>
              </div>
            </>
          )}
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
  background: "#e5e7eb",
  margin: "20px 0",
};