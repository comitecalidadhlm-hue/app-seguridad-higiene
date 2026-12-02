
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";
import { Nav } from "@/components/Nav";

const secciones = [
  {
    id: "consultora",
    icono: "building-2",
    titulo: "Datos de la consultora",
    descripcion:
      "Información institucional, razón social, CUIT, domicilio y datos de contacto.",
    detalle:
      "Permitirá administrar los datos institucionales utilizados en informes y documentos.",
  },
  {
    id: "identidad",
    icono: "palette",
    titulo: "Identidad visual",
    descripcion:
      "Logotipo, colores e imagen institucional.",
    detalle:
      "Permitirá personalizar la identidad visual de la consultora y sus documentos.",
  },
  {
    id: "parametros",
    icono: "settings",
    titulo: "Parámetros generales",
    descripcion:
      "Configuración operativa y preferencias del sistema.",
    detalle:
      "Permitirá definir los parámetros generales de funcionamiento de la aplicación.",
  },
  {
    id: "alertas",
    icono: "bell",
    titulo: "Alertas y vencimientos",
    descripcion:
      "Plazos de aviso, actividades pendientes y documentación.",
    detalle:
      "Permitirá configurar los períodos de anticipación para alertas y vencimientos.",
  },
  {
    id: "integraciones",
    icono: "database",
    titulo: "Integraciones",
    descripcion:
      "Google Sheets y servicios externos.",
    detalle:
      "Permitirá administrar las integraciones autorizadas del sistema.",
  },
  {
    id: "informes",
    icono: "file-text",
    titulo: "Informes y documentos",
    descripcion:
      "Plantillas, encabezados y presentación de informes.",
    detalle:
      "Permitirá configurar los formatos institucionales de los informes técnicos.",
  },
];

export default function ConfiguracionPage() {
  const router = useRouter();

  const [cargando, setCargando] = useState(true);
  const [autorizado, setAutorizado] = useState(false);
  const [error, setError] = useState("");
  const [seccionActiva, setSeccionActiva] =
    useState<string | null>(null);

  useEffect(() => {
    let activo = true;

    async function verificarAcceso() {
      try {
        const supabase = createClient();

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!activo) return;

        if (userError || !user) {
          router.replace("/login");
          return;
        }

        const {
          data: perfil,
          error: perfilError,
        } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (!activo) return;

        if (perfilError || !perfil) {
          setError(
            "No se pudieron verificar los permisos."
          );
          return;
        }

        if (perfil.role !== "dueno") {
          setError(
            "No tenés permisos para acceder a Configuración."
          );
          return;
        }

        setAutorizado(true);
      } catch {
        if (activo) {
          setError(
            "No se pudo verificar el acceso al sistema."
          );
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    }

    verificarAcceso();

    return () => {
      activo = false;
    };
  }, [router]);

  if (cargando) {
    return (
      <main className="container">
        <div className="card">
          Verificando permisos de acceso...
        </div>
      </main>
    );
  }

  if (!autorizado) {
    return (
      <main className="container">
        <div className="card">
          <h2>Acceso restringido</h2>

          <p>
            {error || "Acceso no autorizado."}
          </p>

          <Link
            href="/dashboard"
            className="btn"
          >
            Volver al inicio
          </Link>
        </div>
      </main>
    );
  }

  return (
    <>
      <Nav />

      <main className="container">
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 16,
            marginBottom: 24,
          }}
        >
          <div>
            <h1 style={{ margin: "0 0 8px" }}>
              Configuración
            </h1>

            <p
              style={{
                margin: 0,
                color: "#64748b",
              }}
            >
              Administración general del sistema
            </p>
          </div>

          <Link
            href="/dashboard"
            className="btn"
          >
            Volver al inicio
          </Link>
        </header>

        <div
          className="card"
          style={{
            background: "#eff6ff",
            border: "1px solid #bfdbfe",
            marginBottom: 24,
          }}
        >
          <strong style={{ color: "#1d4ed8" }}>
            Panel de administración
          </strong>

          <p
            style={{
              margin: "8px 0 0",
              color: "#475569",
              lineHeight: 1.5,
            }}
          >
            Espacio reservado al Superadministrador
            para gestionar los parámetros generales
            de Seguridad e Higiene.
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
            gap: 18,
          }}
        >
          {secciones.map((seccion) => (
            <section
              key={seccion.id}
              className="card"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 14,
                minWidth: 0,
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  background: "#eaf2ff",
                  color: "#2563eb",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icono nombre={seccion.icono} />
              </div>

              <h3 style={{ margin: 0 }}>
                {seccion.titulo}
              </h3>

              <p
                style={{
                  margin: 0,
                  color: "#64748b",
                  fontSize: 14,
                  lineHeight: 1.6,
                  flex: 1,
                }}
              >
                {seccion.descripcion}
              </p>

              <button
                type="button"
                className="btn"
                aria-expanded={
                  seccionActiva === seccion.id
                }
                onClick={() =>
                  setSeccionActiva(
                    seccionActiva === seccion.id
                      ? null
                      : seccion.id
                  )
                }
                style={{ width: "100%" }}
              >
                {seccionActiva === seccion.id
                  ? "Cerrar detalle"
                  : "Ver configuración"}
              </button>

              {seccionActiva === seccion.id && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 10,
                    background: "#f1f5f9",
                    fontSize: 14,
                    lineHeight: 1.6,
                    color: "#475569",
                  }}
                >
                  <strong>
                    Próxima implementación
                  </strong>

                  <p style={{ margin: "8px 0 0" }}>
                    {seccion.detalle}
                  </p>
                </div>
              )}
            </section>
          ))}
        </div>

        <footer
          style={{
            marginTop: 32,
            paddingTop: 16,
            borderTop: "1px solid #e2e8f0",
            color: "#64748b",
            fontSize: 13,
          }}
        >
          Seguridad e Higiene · Configuración V1.0
        </footer>
      </main>
    </>
  );
}

function Icono({ nombre }: { nombre: string }) {
  const trazos: Record<string, React.ReactNode> = {
    "building-2": (
      <>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M9 21v-5h6v5M9 7h.01M15 7h.01M9 11h.01M15 11h.01" />
      </>
    ),

    palette: (
      <>
        <path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.4-3.4 1.5 1.5 0 0 1 1.1-2.6H18a3 3 0 0 0 3-3c0-5-4-9-9-9Z" />
        <path d="M7.5 11h.01M10 7h.01M15 7h.01M18 11h.01" />
      </>
    ),

    settings: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3" />
      </>
    ),

    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </>
    ),

    database: (
      <>
        <ellipse cx="12" cy="5" rx="8" ry="3" />
        <path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0" />
      </>
    ),

    "file-text": (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6M8 13h8M8 17h8" />
      </>
    ),
  };

  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {trazos[nombre]}
    </svg>
  );
}
