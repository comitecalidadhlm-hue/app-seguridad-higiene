"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Riesgo = {
  id: string;
  titulo: string;
  sector: string | null;
  descripcion: string | null;
  probabilidad: number;
  consecuencia: number;
  nivel_riesgo: number;
  medidas_preventivas: string | null;
  estado: string;
  observaciones: string | null;
};

type Establecimiento = {
  id: string;
  nombre: string;
};

export default function RiesgosPage() {
  const params = useParams();

  const clientId = params.id as string;
  const establecimientoId = params.establecimientoId as string;

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [riesgos, setRiesgos] = useState<Riesgo[]>([]);
  const [cargando, setCargando] = useState(true);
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
        data: riesgosData,
        error: riesgosError,
      } = await supabase
        .from("risks")
        .select(`
          id,
          titulo,
          sector,
          descripcion,
          probabilidad,
          consecuencia,
          nivel_riesgo,
          medidas_preventivas,
          estado,
          observaciones
        `)
        .eq("client_id", clientId)
        .eq("establishment_id", establecimientoId)
        .order("nivel_riesgo", { ascending: false });

      if (riesgosError) {
        console.error(
          "Error al cargar riesgos:",
          riesgosError
        );

        setError(
          `No se pudieron cargar los riesgos: ${riesgosError.message}`
        );

        setCargando(false);
        return;
      }

      setRiesgos(riesgosData ?? []);
      setCargando(false);
    }

    if (clientId && establecimientoId) {
      cargarDatos();
    }
  }, [clientId, establecimientoId]);

  function mostrarEstado(estado: string) {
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

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p>Cargando riesgos...</p>
          </div>
        </main>
      </>
    );
  }

  if (error) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p style={{ color: "#dc2626" }}>
              {error}
            </p>

            <Link
              className="btn"
              href={`/clientes/${clientId}/establecimientos/${establecimientoId}`}
            >
              Volver
            </Link>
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
            alignItems: "center",
            gap: 16,
            flexWrap: "wrap",
            marginBottom: 20,
          }}
        >
          <div>
            <h1 style={{ marginBottom: 6 }}>
              Riesgos
            </h1>

            <p style={{ margin: 0 }}>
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
            <Link
              className="btn"
              href={`/clientes/${clientId}/establecimientos/${establecimientoId}`}
            >
              Volver
            </Link>

            <Link
              className="btn"
              href={`/clientes/${clientId}/establecimientos/${establecimientoId}/riesgos/nuevo`}
            >
              Nuevo riesgo
            </Link>
          </div>
        </div>

        {riesgos.length === 0 && (
          <div className="card">
            <p>
              Todavía no hay riesgos cargados para este establecimiento.
            </p>
          </div>
        )}

        {riesgos.length > 0 && (
          <div
            className="card"
            style={{
              overflowX: "auto",
            }}
          >
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: 900,
              }}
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
                    Prob.
                  </th>

                  <th style={thStyle}>
                    Consecuencia
                  </th>

                  <th style={thStyle}>
                    Nivel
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
                {riesgos.map((riesgo) => (
                  <tr key={riesgo.id}>
                    <td style={tdStyle}>
                      <strong>
                        {riesgo.titulo}
                      </strong>

                      {riesgo.descripcion && (
                        <div
                          style={{
                            marginTop: 4,
                            fontSize: 14,
                          }}
                        >
                          {riesgo.descripcion}
                        </div>
                      )}
                    </td>

                    <td style={tdStyle}>
                      {riesgo.sector || "-"}
                    </td>

                    <td style={tdStyle}>
                      {riesgo.probabilidad}
                    </td>

                    <td style={tdStyle}>
                      {riesgo.consecuencia}
                    </td>

                    <td style={tdStyle}>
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
                    </td>

                    <td style={tdStyle}>
                      {mostrarEstado(
                        riesgo.estado
                      )}
                    </td>

                    <td style={tdStyle}>
                      <Link
                        className="btn"
                        href={`/clientes/${clientId}/establecimientos/${establecimientoId}/riesgos/${riesgo.id}`}
                      >
                        Ver
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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