"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Rol =
  | "dueno"
  | "administrador"
  | "tecnico"
  | "consulta";

type Perfil = {
  id: string;
  nombre: string | null;
  apellido: string | null;
  telefono: string | null;
  role: Rol;
  activo: boolean;
  created_at: string | null;
};

export default function UsuariosPage() {
  const router = useRouter();

  const [usuarios, setUsuarios] = useState<Perfil[]>([]);
  const [miPerfil, setMiPerfil] = useState<Perfil | null>(null);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let componenteActivo = true;

    async function cargarDatos() {
      setCargando(true);
      setError("");

      const supabase = createClient();

      /*
       * 1. OBTENER USUARIO AUTENTICADO
       */

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (!componenteActivo) return;

      if (userError || !user) {
        console.error(
          "Error al obtener usuario autenticado:",
          userError
        );

        router.replace("/login");
        return;
      }

      /*
       * 2. OBTENER PERFIL DEL USUARIO ACTUAL
       */

      const {
        data: perfilActual,
        error: perfilError,
      } = await supabase
        .from("profiles")
        .select(`
          id,
          nombre,
          apellido,
          telefono,
          role,
          activo,
          created_at
        `)
        .eq("id", user.id)
        .single();

      if (!componenteActivo) return;

      if (perfilError || !perfilActual) {
        console.error(
          "Error al obtener perfil:",
          perfilError
        );

        setError(
          "No se pudo determinar el perfil del usuario."
        );

        setCargando(false);
        return;
      }

      const perfil = perfilActual as Perfil;

      setMiPerfil(perfil);

      /*
       * 3. CONTROL DE ACCESO
       *
       * dueno = Superadministrador
       * administrador = Administrador
       */

      const puedeAdministrarUsuarios =
        perfil.role === "dueno" ||
        perfil.role === "administrador";

      if (!puedeAdministrarUsuarios) {
        router.replace("/dashboard");
        return;
      }

      /*
       * 4. CARGAR TODOS LOS PERFILES
       */

      const {
        data: usuariosData,
        error: usuariosError,
      } = await supabase
        .from("profiles")
        .select(`
          id,
          nombre,
          apellido,
          telefono,
          role,
          activo,
          created_at
        `)
        .order("nombre", {
          ascending: true,
        });

      if (!componenteActivo) return;

      if (usuariosError) {
        console.error(
          "Error al cargar usuarios:",
          usuariosError
        );

        setError(
          `No se pudieron cargar los usuarios: ${usuariosError.message}`
        );

        setCargando(false);
        return;
      }

      setUsuarios(
        (usuariosData ?? []) as Perfil[]
      );

      setCargando(false);
    }

    cargarDatos();

    return () => {
      componenteActivo = false;
    };
  }, [router]);

  /*
   * NOMBRE COMPLETO
   */

  function nombreCompleto(usuario: Perfil) {
    const nombre =
      usuario.nombre?.trim() ?? "";

    const apellido =
      usuario.apellido?.trim() ?? "";

    const resultado =
      `${nombre} ${apellido}`.trim();

    return resultado || "Sin nombre";
  }

  /*
   * NOMBRE DEL ROL PARA MOSTRAR
   */

  function mostrarRol(role: Rol) {
    switch (role) {
      case "dueno":
        return "Superadministrador";

      case "administrador":
        return "Administrador";

      case "tecnico":
        return "Técnico";

      case "consulta":
        return "Consulta";

      default:
        return role;
    }
  }

  /*
   * CONTROL DE EDICIÓN
   */

  function puedeEditar(usuario: Perfil) {
    if (!miPerfil) {
      return false;
    }

    /*
     * SUPERADMINISTRADOR
     *
     * Puede administrar cualquier usuario.
     */

    if (miPerfil.role === "dueno") {
      return true;
    }

    /*
     * ADMINISTRADOR
     *
     * No puede modificar un Superadministrador.
     */

    if (
      miPerfil.role === "administrador" &&
      usuario.role === "dueno"
    ) {
      return false;
    }

    return miPerfil.role === "administrador";
  }

  /*
   * CREACIÓN DE USUARIOS
   */

  function puedeCrearUsuario() {
    return (
      miPerfil?.role === "dueno" ||
      miPerfil?.role === "administrador"
    );
  }

  /*
   * CARGANDO
   */

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p style={{ margin: 0 }}>
              Cargando usuarios...
            </p>
          </div>
        </main>
      </>
    );
  }

  /*
   * ERROR
   */

  if (error) {
    return (
      <>
        <Nav />

        <main className="container">
          <div
            className="card"
            style={{
              border: "1px solid #dc2626",
            }}
          >
            <h2
              style={{
                marginTop: 0,
              }}
            >
              No se pudieron cargar los usuarios
            </h2>

            <p
              style={{
                color: "#dc2626",
                marginBottom: 0,
              }}
            >
              {error}
            </p>
          </div>

          <button
            className="btn"
            type="button"
            style={{
              marginTop: 20,
            }}
            onClick={() =>
              router.push("/dashboard")
            }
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
        {/* ENCABEZADO */}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 16,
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
              Usuarios
            </h1>

            <p
              style={{
                margin: 0,
                color: "#6b7280",
              }}
            >
              Administración de usuarios y roles
            </p>
          </div>

          {puedeCrearUsuario() && (
            <button
              type="button"
              className="btn"
              onClick={() =>
                router.push("/usuarios/nuevo")
              }
            >
              Nuevo usuario
            </button>
          )}
        </div>

        {/* RESUMEN */}

        <div
          className="card"
          style={{
            marginBottom: 20,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 20,
              flexWrap: "wrap",
            }}
          >
            <div>
              <strong>
                Usuarios registrados
              </strong>

              <p
                style={{
                  margin: "4px 0 0",
                  color: "#6b7280",
                }}
              >
                Gestioná los usuarios que tienen acceso al sistema.
              </p>
            </div>

            <div
              style={{
                padding: "8px 14px",
                border: "1px solid #e5e7eb",
                borderRadius: 8,
              }}
            >
              <strong>
                {usuarios.length}
              </strong>{" "}
              {usuarios.length === 1
                ? "usuario"
                : "usuarios"}
            </div>
          </div>
        </div>

        {/* TABLA */}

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
              minWidth: 760,
            }}
          >
            <thead>
              <tr>
                <th style={thStyle}>
                  Usuario
                </th>

                <th style={thStyle}>
                  Teléfono
                </th>

                <th style={thStyle}>
                  Rol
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
              {usuarios.map((usuario) => (
                <tr key={usuario.id}>
                  <td style={tdStyle}>
                    <strong>
                      {nombreCompleto(usuario)}
                    </strong>

                    {usuario.id ===
                      miPerfil?.id && (
                      <div
                        style={{
                          fontSize: 13,
                          color: "#6b7280",
                          marginTop: 3,
                        }}
                      >
                        Tu usuario
                      </div>
                    )}
                  </td>

                  <td style={tdStyle}>
                    {usuario.telefono || "-"}
                  </td>

                  <td style={tdStyle}>
                    <span
                      style={{
                        fontWeight: 600,
                        color:
                          usuario.role === "dueno"
                            ? "#7c3aed"
                            : usuario.role === "administrador"
                              ? "#1d4ed8"
                              : usuario.role === "tecnico"
                                ? "#166534"
                                : "#6b7280",
                      }}
                    >
                      {mostrarRol(usuario.role)}
                    </span>
                  </td>

                  <td style={tdStyle}>
                    <span
                      style={{
                        color: usuario.activo
                          ? "#15803d"
                          : "#dc2626",
                        fontWeight: 600,
                      }}
                    >
                      {usuario.activo
                        ? "Activo"
                        : "Inactivo"}
                    </span>
                  </td>

                  <td style={tdStyle}>
                    {puedeEditar(usuario) ? (
                      <button
                        type="button"
                        className="btn"
                        onClick={() =>
                          router.push(
                            `/usuarios/${usuario.id}`
                          )
                        }
                      >
                        Ver / Editar
                      </button>
                    ) : (
                      <span
                        style={{
                          color: "#6b7280",
                          fontSize: 14,
                        }}
                      >
                        Protegido
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {usuarios.length === 0 && (
            <div
              style={{
                paddingTop: 16,
              }}
            >
              <p
                style={{
                  margin: 0,
                }}
              >
                No hay usuarios registrados.
              </p>
            </div>
          )}
        </div>

        {/* INFORMACIÓN DE SEGURIDAD */}

        {miPerfil?.role === "administrador" && (
          <div
            className="card"
            style={{
              marginTop: 20,
            }}
          >
            <strong>
              Permisos del Administrador
            </strong>

            <p
              style={{
                marginBottom: 0,
                color: "#6b7280",
              }}
            >
              Podés administrar usuarios y roles operativos, pero los
              Superadministradores están protegidos y solo pueden ser
              modificados por otro Superadministrador.
            </p>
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
  verticalAlign: "middle" as const,
};