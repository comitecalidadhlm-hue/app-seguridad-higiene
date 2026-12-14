
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Rol =
  | "dueno"
  | "administrador"
  | "tecnico"
  | "consulta";

type Cliente = {
  id: string;
  razon_social: string | null;
  nombre_fantasia: string | null;
};

type Establecimiento = {
  id: string;
  nombre: string;
  direccion: string | null;
  localidad: string | null;
  provincia: string | null;
  actividad: string | null;
  cantidad_trabajadores: number | null;
  superficie_m2: number | null;
  activo: boolean;
};

export default function EstablecimientosPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;

  const [miRol, setMiRol] = useState<Rol | null>(null);

  const [cliente, setCliente] =
    useState<Cliente | null>(null);

  const [establecimientos, setEstablecimientos] =
    useState<Establecimiento[]>([]);

  const [cargando, setCargando] = useState(true);
  const [restringido, setRestringido] = useState(false);
  const [error, setError] = useState("");

  const puedeCrear =
    miRol === "dueno" ||
    miRol === "administrador";

  useEffect(() => {
    let vigente = true;

    async function cargarDatos() {
      setCargando(true);
      setError("");
      setRestringido(false);
      setCliente(null);
      setEstablecimientos([]);
      setMiRol(null);

      const supabase = createClient();

      try {
        // 1. VERIFICAR SESIÓN

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!vigente) return;

        if (userError || !user) {
          router.replace("/login");
          return;
        }

        // 2. VERIFICAR PERFIL

        const {
          data: perfil,
          error: perfilError,
        } = await supabase
          .from("profiles")
          .select("role, activo")
          .eq("id", user.id)
          .single();

        if (!vigente) return;

        if (
          perfilError ||
          !perfil ||
          perfil.activo !== true
        ) {
          setRestringido(true);
          return;
        }

        const rolActual = perfil.role as Rol;

        if (
          ![
            "dueno",
            "administrador",
            "tecnico",
            "consulta",
          ].includes(rolActual)
        ) {
          setRestringido(true);
          return;
        }

        setMiRol(rolActual);

        // 3. VERIFICAR ACCESO AL CLIENTE
        // Supabase debe aplicar las políticas RLS.

        const {
          data: clienteData,
          error: clienteError,
        } = await supabase
          .from("clients")
          .select(`
            id,
            razon_social,
            nombre_fantasia
          `)
          .eq("id", clientId)
          .maybeSingle();

        if (!vigente) return;

        if (clienteError) {
          console.error(
            "Error al verificar cliente:",
            clienteError
          );

          setError(
            "No se pudo verificar el acceso al cliente."
          );

          return;
        }

        if (!clienteData) {
          setRestringido(true);
          return;
        }

        // 4. CARGAR ESTABLECIMIENTOS
        // RLS debe limitar los registros autorizados.

        const {
          data: establecimientosData,
          error: establecimientosError,
        } = await supabase
          .from("establishments")
          .select(`
            id,
            nombre,
            direccion,
            localidad,
            provincia,
            actividad,
            cantidad_trabajadores,
            superficie_m2,
            activo
          `)
          .eq("client_id", clientId)
          .order("created_at", {
            ascending: false,
          });

        if (!vigente) return;

        if (establecimientosError) {
          console.error(
            "Error al cargar establecimientos:",
            establecimientosError
          );

          setError(
            "No se pudieron cargar los establecimientos."
          );

          return;
        }

        setCliente(clienteData);

        setEstablecimientos(
          establecimientosData ?? []
        );

      } catch (err) {
        console.error(err);

        if (vigente) {
          setError(
            "Ocurrió un error al verificar los permisos."
          );
        }

      } finally {
        if (vigente) {
          setCargando(false);
        }
      }
    }

    if (clientId) {
      cargarDatos();
    }

    return () => {
      vigente = false;
    };
  }, [clientId, router]);

  // ESTADO DE CARGA

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <h1>Establecimientos</h1>

          <div className="card">
            <p style={{ margin: 0 }}>
              Verificando permisos y cargando
              establecimientos...
            </p>
          </div>
        </main>
      </>
    );
  }

  // ACCESO RESTRINGIDO

  if (restringido) {
    return (
      <>
        <Nav />

        <main className="container">
          <h1>Establecimientos</h1>

          <div className="card" style={emptyStyle}>
            <div style={iconStyle}>
              <ShieldIcon />
            </div>

            <h2>Acceso restringido</h2>

            <p style={messageStyle}>
              No tenés autorización vigente para
              acceder a los establecimientos de
              este cliente o el registro no se
              encuentra disponible.
            </p>

            <p style={messageStyle}>
              Solicitá asistencia al administrador.
            </p>

            <Link className="btn" href="/clientes">
              Volver a clientes
            </Link>
          </div>
        </main>
      </>
    );
  }

  // ERROR DE CARGA

  if (error) {
    return (
      <>
        <Nav />

        <main className="container">
          <h1>Establecimientos</h1>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>
              No se pudieron cargar los establecimientos
            </h2>

            <p style={{ color: "#dc2626" }}>
              {error}
            </p>

            <div style={actionsStyle}>
              <button
                className="btn"
                type="button"
                onClick={() => window.location.reload()}
              >
                Reintentar
              </button>

              <Link
                className="btn"
                href="/clientes"
              >
                Volver a clientes
              </Link>
            </div>
          </div>
        </main>
      </>
    );
  }

  // LISTADO PRINCIPAL

  return (
    <>
      <Nav />

      <main className="container">

        {/* ENCABEZADO */}

        <div style={headerStyle}>
          <div>
            <h1 style={{ marginBottom: 6 }}>
              Establecimientos
            </h1>

            <p
              style={{
                margin: 0,
                color: "#6b7280",
              }}
            >
              {cliente?.razon_social ||
                cliente?.nombre_fantasia ||
                "Cliente"}
            </p>
          </div>

          <div style={actionsStyle}>
            <Link
              className="btn"
              href={`/clientes/${clientId}`}
            >
              Volver
            </Link>

            {puedeCrear && (
              <Link
                className="btn"
                href={`/clientes/${clientId}/establecimientos/nuevo`}
              >
                Nuevo establecimiento
              </Link>
            )}
          </div>
        </div>

        {/* CONTADOR */}

        <div
          className="card"
          style={{ marginBottom: 20 }}
        >
          <div style={counterStyle}>
            <div>
              <strong>
                {puedeCrear
                  ? "Establecimientos registrados"
                  : "Establecimientos autorizados"}
              </strong>

              <p
                style={{
                  margin: "4px 0 0",
                  color: "#6b7280",
                }}
              >
                {puedeCrear
                  ? "Gestión de plantas, sucursales y establecimientos del cliente."
                  : "Visualización según las autorizaciones administrativas vigentes."}
              </p>
            </div>

            <div style={counterBadgeStyle}>
              <strong>
                {establecimientos.length}
              </strong>{" "}
              {establecimientos.length === 1
                ? "establecimiento"
                : "establecimientos"}
            </div>
          </div>
        </div>

        {/* SIN ESTABLECIMIENTOS */}

        {establecimientos.length === 0 && (
          <div className="card">

            {puedeCrear ? (
              <>
                <h2 style={{ marginTop: 0 }}>
                  Todavía no hay establecimientos
                </h2>

                <p>
                  Este cliente todavía no tiene
                  establecimientos cargados.
                </p>

                <Link
                  className="btn"
                  href={`/clientes/${clientId}/establecimientos/nuevo`}
                >
                  Crear primer establecimiento
                </Link>
              </>
            ) : (
              <div style={emptyStyle}>
                <div style={iconStyle}>
                  <ShieldIcon />
                </div>

                <h2>
                  No tenés establecimientos autorizados
                </h2>

                <p style={messageStyle}>
                  No hay establecimientos disponibles
                  dentro de tu alcance de acceso actual.
                </p>

                <p style={messageStyle}>
                  Solicitá al administrador una
                  autorización de acceso.
                </p>
              </div>
            )}

          </div>
        )}

        {/* TABLA */}

        {establecimientos.length > 0 && (
          <div
            className="card"
            style={{ overflowX: "auto" }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 1000,
                borderCollapse: "collapse",
              }}
            >
              <thead>
                <tr>
                  <th style={thStyle}>Nombre</th>
                  <th style={thStyle}>Actividad</th>
                  <th style={thStyle}>Dirección</th>
                  <th style={thStyle}>Localidad</th>
                  <th style={thStyle}>Provincia</th>
                  <th style={thStyle}>Trabajadores</th>
                  <th style={thStyle}>Superficie</th>
                  <th style={thStyle}>Estado</th>
                  <th style={thStyle}>Acción</th>
                </tr>
              </thead>

              <tbody>
                {establecimientos.map(
                  (establecimiento) => (
                    <tr key={establecimiento.id}>

                      <td style={tdStyle}>
                        <strong>
                          {establecimiento.nombre}
                        </strong>
                      </td>

                      <td style={tdStyle}>
                        {establecimiento.actividad || "-"}
                      </td>

                      <td style={tdStyle}>
                        {establecimiento.direccion || "-"}
                      </td>

                      <td style={tdStyle}>
                        {establecimiento.localidad || "-"}
                      </td>

                      <td style={tdStyle}>
                        {establecimiento.provincia || "-"}
                      </td>

                      <td style={tdStyle}>
                        {establecimiento.cantidad_trabajadores ?? "-"}
                      </td>

                      <td style={tdStyle}>
                        {establecimiento.superficie_m2 !== null
                          ? `${establecimiento.superficie_m2} m²`
                          : "-"}
                      </td>

                      <td style={tdStyle}>
                        <strong
                          style={{
                            color: establecimiento.activo
                              ? "#166534"
                              : "#6b7280",
                          }}
                        >
                          {establecimiento.activo
                            ? "Activo"
                            : "Inactivo"}
                        </strong>
                      </td>

                      <td style={tdStyle}>
                        <Link
                          className="btn"
                          href={`/clientes/${clientId}/establecimientos/${establecimiento.id}`}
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

      </main>
    </>
  );
}

function ShieldIcon() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

const headerStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 16,
  marginBottom: 20,
  flexWrap: "wrap" as const,
};

const actionsStyle = {
  display: "flex",
  gap: 10,
  flexWrap: "wrap" as const,
};

const counterStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 16,
  flexWrap: "wrap" as const,
};

const counterBadgeStyle = {
  padding: "8px 14px",
  border: "1px solid #e5e7eb",
  borderRadius: 8,
};

const emptyStyle = {
  textAlign: "center" as const,
  padding: "40px 20px",
};

const iconStyle = {
  width: 52,
  height: 52,
  margin: "0 auto 16px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#f1f5f9",
  color: "#64748b",
  borderRadius: 14,
};

const messageStyle = {
  color: "#64748b",
  maxWidth: 460,
  margin: "10px auto 20px",
  lineHeight: 1.6,
};

const thStyle = {
  textAlign: "left" as const,
  padding: "12px",
  borderBottom: "1px solid #d1d5db",
  whiteSpace: "nowrap" as const,
};

const tdStyle = {
  padding: "12px",
  borderBottom: "1px solid #e5e7eb",
  verticalAlign: "middle" as const,
};
