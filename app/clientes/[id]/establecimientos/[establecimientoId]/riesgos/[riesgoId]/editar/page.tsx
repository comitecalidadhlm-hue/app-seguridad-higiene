"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Riesgo = {
  id: string;
  client_id: string;
  establishment_id: string;
  titulo: string;
  sector: string | null;
  descripcion: string | null;
  probabilidad: number;
  consecuencia: number;
  nivel_riesgo: number;
  medidas_preventivas: string | null;
  estado: "abierto" | "en_tratamiento" | "controlado" | "cerrado";
  observaciones: string | null;
  created_at: string;
};

type Establecimiento = {
  id: string;
  nombre: string;
};

export default function DetalleRiesgoPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;
  const establecimientoId =
    params.establecimientoId as string;
  const riesgoId = params.riesgoId as string;

  const [riesgo, setRiesgo] =
    useState<Riesgo | null>(null);

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [cargando, setCargando] =
    useState(true);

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
        data: riesgoData,
        error: riesgoError,
      } = await supabase
        .from("risks")
        .select(`
          id,
          client_id,
          establishment_id,
          titulo,
          sector,
          descripcion,
          probabilidad,
          consecuencia,
          nivel_riesgo,
          medidas_preventivas,
          estado,
          observaciones,
          created_at
        `)
        .eq("id", riesgoId)
        .eq("client_id", clientId)
        .eq(
          "establishment_id",
          establecimientoId
        )
        .single();

      if (riesgoError) {
        setError(
          `No se pudo cargar el riesgo: ${riesgoError.message}`
        );

        setCargando(false);
        return;
      }

      setRiesgo(riesgoData);
      setCargando(false);
    }

    if (
      clientId &&
      establecimientoId &&
      riesgoId
    ) {
      cargarDatos();
    }
  }, [
    clientId,
    establecimientoId,
    riesgoId,
  ]);

  function mostrarEstado(
    estado: Riesgo["estado"]
  ) {
    switch (estado) {
      case "abierto":
        return "Abierto";

      case "en_tratamiento":
        return "En tratamiento";

      case "controlado":
        return "Controlado";

      case "cerrado":
        return "Cerrado";

      default:
        return estado;
    }
  }

  function mostrarNivel(valor: number) {
    if (valor >= 16) {
      return "Crítico";
    }

    if (valor >= 10) {
      return "Alto";
    }

    if (valor >= 5) {
      return "Medio";
    }

    return "Bajo";
  }

  function estiloNivel(valor: number) {
    if (valor >= 16) {
      return {
        color: "#991b1b",
        fontWeight: 700,
      };
    }

    if (valor >= 10) {
      return {
        color: "#c2410c",
        fontWeight: 700,
      };
    }

    if (valor >= 5) {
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

  function volver() {
    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/riesgos`
    );
  }

  function editar() {
    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/riesgos/${riesgoId}/editar`
    );
  }

  async function eliminarRiesgo() {
    if (!riesgo || eliminando) {
      return;
    }

    const confirmar =
      window.confirm(
        `¿Seguro que querés eliminar el riesgo "${riesgo.titulo}"?\n\nEsta acción no se puede deshacer.`
      );

    if (!confirmar) {
      return;
    }

    setEliminando(true);
    setError("");

    const supabase = createClient();

    const {
      error: deleteError,
    } = await supabase
      .from("risks")
      .delete()
      .eq("id", riesgo.id)
      .eq("client_id", clientId)
      .eq(
        "establishment_id",
        establecimientoId
      );

    if (deleteError) {
      console.error(
        "Error al eliminar riesgo:",
        deleteError
      );

      setError(
        `No se pudo eliminar el riesgo: ${deleteError.message}`
      );

      setEliminando(false);
      return;
    }

    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/riesgos`
    );

    router.refresh();
  }

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p>
              Cargando riesgo...
            </p>
          </div>
        </main>
      </>
    );
  }

  if (!riesgo) {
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
                "No se encontró el riesgo."}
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
              Detalle del riesgo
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
              disabled={eliminando}
            >
              Volver
            </button>

            <button
              className="btn"
              type="button"
              onClick={editar}
              disabled={eliminando}
            >
              Editar
            </button>

            <button
              className="btn"
              type="button"
              onClick={eliminarRiesgo}
              disabled={eliminando}
              style={{
                backgroundColor: "#b91c1c",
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
              <strong>Riesgo</strong>

              <span>
                {riesgo.titulo}
              </span>
            </div>

            <div style={campoStyle}>
              <strong>Estado</strong>

              <span>
                {mostrarEstado(
                  riesgo.estado
                )}
              </span>
            </div>
          </div>

          <div style={separadorStyle} />

          <div style={filaStyle}>
            <div style={campoStyle}>
              <strong>Sector</strong>

              <span>
                {riesgo.sector || "-"}
              </span>
            </div>

            <div style={campoStyle}>
              <strong>Probabilidad</strong>

              <span>
                {riesgo.probabilidad}
              </span>
            </div>

            <div style={campoStyle}>
              <strong>Consecuencia</strong>

              <span>
                {riesgo.consecuencia}
              </span>
            </div>

            <div style={campoStyle}>
              <strong>Nivel de riesgo</strong>

              <span
                style={estiloNivel(
                  riesgo.nivel_riesgo
                )}
              >
                {mostrarNivel(
                  riesgo.nivel_riesgo
                )}{" "}
                ({riesgo.nivel_riesgo})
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
              {riesgo.descripcion ||
                "-"}
            </span>
          </div>

          <div style={separadorStyle} />

          <div style={campoStyle}>
            <strong>
              Medidas preventivas
            </strong>

            <span
              style={{
                whiteSpace: "pre-wrap",
              }}
            >
              {riesgo.medidas_preventivas ||
                "-"}
            </span>
          </div>

          <div style={separadorStyle} />

          <div style={campoStyle}>
            <strong>
              Observaciones
            </strong>

            <span
              style={{
                whiteSpace: "pre-wrap",
              }}
            >
              {riesgo.observaciones ||
                "-"}
            </span>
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
  flexDirection: "column" as const,
  gap: 6,
};

const separadorStyle = {
  height: 1,
  background: "#e5e7eb",
  margin: "20px 0",
};