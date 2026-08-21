"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Visita = {
  id: string;
  client_id: string;
  establishment_id: string;
  job_id: string | null;
  tecnico_id: string;
  fecha_programada: string | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  motivo: string | null;
  observaciones: string | null;
  cerrada: boolean;
  created_at: string;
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

export default function DetalleVisitaPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;
  const establecimientoId = params.establecimientoId as string;
  const visitaId = params.visitaId as string;

  const [visita, setVisita] = useState<Visita | null>(null);

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [tecnico, setTecnico] =
    useState<Tecnico | null>(null);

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

      const {
        data: visitaData,
        error: visitaError,
      } = await supabase
        .from("visits")
        .select(`
          id,
          client_id,
          establishment_id,
          job_id,
          tecnico_id,
          fecha_programada,
          fecha_inicio,
          fecha_fin,
          motivo,
          observaciones,
          cerrada,
          created_at
        `)
        .eq("id", visitaId)
        .eq("client_id", clientId)
        .eq("establishment_id", establecimientoId)
        .single();

      if (visitaError) {
        console.error(
          "Error al cargar visita:",
          visitaError
        );

        setError(
          `No se pudo cargar la visita: ${visitaError.message}`
        );

        setCargando(false);
        return;
      }

      setVisita(visitaData);

      if (visitaData.tecnico_id) {
        const {
          data: tecnicoData,
          error: tecnicoError,
        } = await supabase
          .from("profiles")
          .select("id, nombre, apellido")
          .eq("id", visitaData.tecnico_id)
          .single();

        if (tecnicoError) {
          console.error(
            "Error al cargar técnico:",
            tecnicoError
          );
        } else {
          setTecnico(tecnicoData);
        }
      }

      setCargando(false);
    }

    if (clientId && establecimientoId && visitaId) {
      cargarDatos();
    }
  }, [clientId, establecimientoId, visitaId]);

  async function iniciarVisita() {
    if (!visita) return;

    if (visita.fecha_inicio) {
      return;
    }

    setProcesando(true);
    setError("");

    const supabase = createClient();
    const ahora = new Date().toISOString();

    const { error: updateError } = await supabase
      .from("visits")
      .update({
        fecha_inicio: ahora,
      })
      .eq("id", visita.id)
      .eq("client_id", clientId)
      .eq("establishment_id", establecimientoId);

    if (updateError) {
      console.error(
        "Error al iniciar visita:",
        updateError
      );

      setError(
        `No se pudo iniciar la visita: ${updateError.message}`
      );

      setProcesando(false);
      return;
    }

    setVisita({
      ...visita,
      fecha_inicio: ahora,
    });

    setProcesando(false);
  }

  async function finalizarVisita() {
    if (!visita) return;

    if (!visita.fecha_inicio) {
      setError("La visita todavía no fue iniciada.");
      return;
    }

    if (visita.cerrada || visita.fecha_fin) {
      return;
    }

    setProcesando(true);
    setError("");

    const supabase = createClient();
    const ahora = new Date().toISOString();

    const { error: updateError } = await supabase
      .from("visits")
      .update({
        fecha_fin: ahora,
        cerrada: true,
      })
      .eq("id", visita.id)
      .eq("client_id", clientId)
      .eq("establishment_id", establecimientoId);

    if (updateError) {
      console.error(
        "Error al finalizar visita:",
        updateError
      );

      setError(
        `No se pudo finalizar la visita: ${updateError.message}`
      );

      setProcesando(false);
      return;
    }

    setVisita({
      ...visita,
      fecha_fin: ahora,
      cerrada: true,
    });

    setProcesando(false);
  }

  function formatearFecha(fecha: string | null) {
    if (!fecha) {
      return "-";
    }

    return new Intl.DateTimeFormat("es-AR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(fecha));
  }

  function obtenerEstado() {
    if (!visita) {
      return "-";
    }

    if (visita.cerrada || visita.fecha_fin) {
      return "Finalizada";
    }

    if (visita.fecha_inicio) {
      return "En curso";
    }

    return "Pendiente";
  }

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p>Cargando visita...</p>
          </div>
        </main>
      </>
    );
  }

  if (error && !visita) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p
              style={{
                margin: 0,
                color: "#dc2626",
              }}
            >
              {error}
            </p>
          </div>

          <button
            className="btn"
            type="button"
            onClick={() =>
              router.push(
                `/clientes/${clientId}/establecimientos/${establecimientoId}/visitas`
              )
            }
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

  if (!visita) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p>No se encontró la visita.</p>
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
              Detalle de visita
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

          <button
            className="btn"
            type="button"
            onClick={() =>
              router.push(
                `/clientes/${clientId}/establecimientos/${establecimientoId}/visitas`
              )
            }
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
            <div style={campoDetalleStyle}>
              <strong>Fecha programada</strong>

              <span>
                {formatearFecha(
                  visita.fecha_programada
                )}
              </span>
            </div>

            <div style={campoDetalleStyle}>
              <strong>Estado</strong>

              <span>{obtenerEstado()}</span>
            </div>
          </div>

          <div style={separadorStyle} />

          <div style={campoDetalleStyle}>
            <strong>Técnico responsable</strong>

            <span>
              {tecnico
                ? `${tecnico.nombre}${
                    tecnico.apellido
                      ? ` ${tecnico.apellido}`
                      : ""
                  }`
                : "-"}
            </span>
          </div>

          <div style={separadorStyle} />

          <div style={campoDetalleStyle}>
            <strong>Motivo</strong>

            <span>{visita.motivo || "-"}</span>
          </div>

          <div style={separadorStyle} />

          <div style={campoDetalleStyle}>
            <strong>Observaciones</strong>

            <span
              style={{
                whiteSpace: "pre-wrap",
              }}
            >
              {visita.observaciones || "-"}
            </span>
          </div>

          <div style={separadorStyle} />

          <div style={filaStyle}>
            <div style={campoDetalleStyle}>
              <strong>Inicio</strong>

              <span>
                {formatearFecha(
                  visita.fecha_inicio
                )}
              </span>
            </div>

            <div style={campoDetalleStyle}>
              <strong>Finalización</strong>

              <span>
                {formatearFecha(
                  visita.fecha_fin
                )}
              </span>
            </div>
          </div>

          {!visita.fecha_inicio &&
            !visita.cerrada && (
              <>
                <div style={separadorStyle} />

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                  }}
                >
                  <button
                    className="btn"
                    type="button"
                    disabled={procesando}
                    onClick={iniciarVisita}
                  >
                    {procesando
                      ? "Iniciando..."
                      : "Iniciar visita"}
                  </button>
                </div>
              </>
            )}

          {visita.fecha_inicio &&
            !visita.fecha_fin &&
            !visita.cerrada && (
              <>
                <div style={separadorStyle} />

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                  }}
                >
                  <button
                    className="btn"
                    type="button"
                    disabled={procesando}
                    onClick={finalizarVisita}
                  >
                    {procesando
                      ? "Finalizando..."
                      : "Finalizar visita"}
                  </button>
                </div>
              </>
            )}

          {(visita.cerrada ||
            visita.fecha_fin) && (
            <>
              <div style={separadorStyle} />

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                }}
              >
                <strong>
                  Visita finalizada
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
    "repeat(auto-fit, minmax(240px, 1fr))",
  gap: 24,
};

const campoDetalleStyle = {
  display: "flex",
  flexDirection: "column" as const,
  gap: 6,
};

const separadorStyle = {
  height: 1,
  background: "#e5e7eb",
  margin: "20px 0",
};