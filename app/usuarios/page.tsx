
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

type Autorizacion = {
  id: string;
  usuario_id: string;
  alcance: "global" | "cliente" | "establecimiento";
  cliente_id: string | null;
  establecimiento_id: string | null;
  activo: boolean;
};

const ROLES: Record<Rol, string> = {
  dueno: "Superadministrador",
  administrador: "Administrador",
  tecnico: "Técnico",
  consulta: "Consulta",
};

const COLORES_ROL: Record<Rol, string> = {
  dueno: "#7c3aed",
  administrador: "#1d4ed8",
  tecnico: "#166534",
  consulta: "#6b7280",
};

function nombreCompleto(usuario: Perfil) {
  return (
    `${usuario.nombre ?? ""} ${usuario.apellido ?? ""}`.trim() ||
    "Sin nombre"
  );
}

function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export default function UsuariosPage() {
  const router = useRouter();

  const [usuarios, setUsuarios] = useState<Perfil[]>([]);

  const [autorizaciones, setAutorizaciones] =
    useState<Autorizacion[]>([]);

  const [miPerfil, setMiPerfil] =
    useState<Perfil | null>(null);

  const [busqueda, setBusqueda] = useState("");

  const [filtroRol, setFiltroRol] =
    useState("todos");

  const [filtroEstado, setFiltroEstado] =
    useState("todos");

  const [cargando, setCargando] = useState(true);

  const [error, setError] = useState("");

  const [errorAutorizaciones, setErrorAutorizaciones] =
    useState("");

  // ==================================================
  // CARGA DE USUARIOS Y AUTORIZACIONES
  // ==================================================

  useEffect(() => {
    let componenteActivo = true;

    async function cargarDatos() {
      setCargando(true);
      setError("");
      setErrorAutorizaciones("");

      try {
        const supabase = createClient();

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!componenteActivo) return;

        if (userError || !user) {
          router.replace("/login");
          return;
        }

        const {
          data: perfilActual,
          error: perfilError,
        } = await supabase
          .from("profiles")
          .select(
            "id, nombre, apellido, telefono, role, activo, created_at"
          )
          .eq("id", user.id)
          .single();

        if (!componenteActivo) return;

        if (perfilError || !perfilActual) {
          throw new Error(
            "No se pudo determinar el perfil del usuario."
          );
        }

        const perfil = perfilActual as Perfil;

        if (
          !perfil.activo ||
          !["dueno", "administrador"].includes(perfil.role)
        ) {
          router.replace("/dashboard");
          return;
        }

        setMiPerfil(perfil);

        const [
          resultadoUsuarios,
          resultadoAutorizaciones,
        ] = await Promise.all([
          supabase
            .from("profiles")
            .select(
              "id, nombre, apellido, telefono, role, activo, created_at"
            )
            .order("nombre", { ascending: true }),

          supabase
            .from("autorizaciones_acceso")
            .select(
              "id, usuario_id, alcance, cliente_id, establecimiento_id, activo"
            )
            .eq("activo", true),
        ]);

        if (!componenteActivo) return;

        if (resultadoUsuarios.error) {
          throw new Error(
            resultadoUsuarios.error.message
          );
        }

        const listadoUsuarios =
          (resultadoUsuarios.data ?? []) as Perfil[];

        setUsuarios(listadoUsuarios);

        if (resultadoAutorizaciones.error) {
          setErrorAutorizaciones(
            "No se pudieron consultar las autorizaciones registradas."
          );

          setAutorizaciones([]);
        } else {
          const listadoAutorizaciones =
            (resultadoAutorizaciones.data ?? []) as Autorizacion[];

          setAutorizaciones(listadoAutorizaciones);
        }

      } catch (err) {
        console.error(err);

        if (componenteActivo) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudieron cargar los usuarios."
          );
        }

      } finally {
        if (componenteActivo) {
          setCargando(false);
        }
      }
    }

    cargarDatos();

    return () => {
      componenteActivo = false;
    };
  }, [router]);

  // ==================================================
  // PERMISOS DE EDICIÓN
  // ==================================================

  function puedeEditar(usuario: Perfil) {
    if (!miPerfil?.activo) {
      return false;
    }

    if (miPerfil.role === "dueno") {
      return true;
    }

    return (
      miPerfil.role === "administrador" &&
      usuario.id !== miPerfil.id &&
      ["tecnico", "consulta"].includes(usuario.role)
    );
  }

  // ==================================================
  // ALCANCE DE AUTORIZACIONES
  // ==================================================

  function obtenerAlcance(usuario: Perfil) {
    if (!usuario.activo) {
      return {
        texto: "Usuario inactivo",
        color: "#6b7280",
        fondo: "#f3f4f6",
      };
    }

    if (
      usuario.role === "dueno" ||
      usuario.role === "administrador"
    ) {
      return {
        texto: "Integral por rol",
        color: "#166534",
        fondo: "#dcfce7",
      };
    }

    if (errorAutorizaciones) {
      return {
        texto: "No verificado",
        color: "#6b7280",
        fondo: "#f3f4f6",
      };
    }

    const permisos = autorizaciones.filter(
      (a) =>
        a.usuario_id === usuario.id &&
        a.activo
    );

    if (
      permisos.some(
        (a) => a.alcance === "global"
      )
    ) {
      return {
        texto: "Global autorizado",
        color: "#166534",
        fondo: "#dcfce7",
      };
    }

    const clientes = new Set(
      permisos
        .filter(
          (a) => a.alcance === "cliente"
        )
        .map((a) => a.cliente_id)
        .filter(Boolean)
    ).size;

    const establecimientos = new Set(
      permisos
        .filter(
          (a) => a.alcance === "establecimiento"
        )
        .map((a) => a.establecimiento_id)
        .filter(Boolean)
    ).size;

    if (
      clientes === 0 &&
      establecimientos === 0
    ) {
      return {
        texto: "Sin autorización",
        color: "#92400e",
        fondo: "#fef3c7",
      };
    }

    const partes: string[] = [];

    if (clientes > 0) {
      partes.push(
        `${clientes} ${
          clientes === 1
            ? "cliente"
            : "clientes"
        }`
      );
    }

    if (establecimientos > 0) {
      partes.push(
        `${establecimientos} ${
          establecimientos === 1
            ? "establecimiento"
            : "establecimientos"
        }`
      );
    }

    return {
      texto: partes.join(" + "),
      color: "#1d4ed8",
      fondo: "#dbeafe",
    };
  }

  // ==================================================
  // BUSCADOR Y FILTROS
  // ==================================================

  const usuariosFiltrados = usuarios.filter(
    (usuario) => {
      const texto = normalizar(
        `${nombreCompleto(usuario)} ${
          usuario.telefono ?? ""
        } ${ROLES[usuario.role]}`
      );

      const coincideBusqueda =
        texto.includes(normalizar(busqueda));

      const coincideRol =
        filtroRol === "todos" ||
        usuario.role === filtroRol;

      const coincideEstado =
        filtroEstado === "todos" ||
        (
          filtroEstado === "activo" &&
          usuario.activo
        ) ||
        (
          filtroEstado === "inactivo" &&
          !usuario.activo
        );

      return (
        coincideBusqueda &&
        coincideRol &&
        coincideEstado
      );
    }
  );

  // ==================================================
  // INDICADORES
  // ==================================================

  const totalActivos = usuarios.filter(
    (u) => u.activo
  ).length;

  const totalInactivos =
    usuarios.length - totalActivos;

  const totalSinAutorizacion = usuarios.filter(
    (u) =>
      u.activo &&
      ["tecnico", "consulta"].includes(u.role) &&
      !autorizaciones.some(
        (a) =>
          a.usuario_id === u.id &&
          a.activo
      )
  ).length;

  // ==================================================
  // PANTALLA DE CARGA
  // ==================================================

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p style={{ margin: 0 }}>
              Cargando usuarios y autorizaciones...
            </p>
          </div>
        </main>
      </>
    );
  }

  // ==================================================
  // ACCESO RESTRINGIDO
  // ==================================================

  if (error || !miPerfil) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">

            <h2 style={{ marginTop: 0 }}>
              Acceso no disponible
            </h2>

            <p
              role="alert"
              style={{ color: "#dc2626" }}
            >
              {error ||
                "No tenés permisos para ingresar."}
            </p>

            <button
              className="btn"
              type="button"
              onClick={() =>
                router.push("/dashboard")
              }
            >
              Volver al inicio
            </button>

          </div>
        </main>
      </>
    );
  }

  // ==================================================
  // INTERFAZ PRINCIPAL
  // ==================================================

  return (
    <>
      <Nav />

      <main className="container">

        {/* ENCABEZADO */}

        <div style={encabezadoStyle}>
          <div>

            <h1 style={{ marginBottom: 6 }}>
              Usuarios
            </h1>

            <p style={textoSecundario}>
              Administración de usuarios, roles y autorizaciones.
            </p>

          </div>

          <button
            className="btn"
            type="button"
            onClick={() =>
              router.push("/usuarios/nuevo")
            }
          >
            Nuevo usuario
          </button>
        </div>

        {/* INDICADORES */}

        <div
          className="card"
          style={{ marginBottom: 16 }}
        >
          <div style={resumenStyle}>

            <div>
              <small style={textoSecundario}>
                Usuarios registrados
              </small>

              <div style={numeroStyle}>
                {usuarios.length}
              </div>
            </div>

            <div>
              <small style={textoSecundario}>
                Activos
              </small>

              <div
                style={{
                  ...numeroStyle,
                  color: "#15803d",
                }}
              >
                {totalActivos}
              </div>
            </div>

            <div>
              <small style={textoSecundario}>
                Inactivos
              </small>

              <div style={numeroStyle}>
                {totalInactivos}
              </div>
            </div>

            <div>
              <small style={textoSecundario}>
                Sin autorización registrada
              </small>

              <div
                style={{
                  ...numeroStyle,
                  color: "#b45309",
                }}
              >
                {errorAutorizaciones
                  ? "—"
                  : totalSinAutorizacion}
              </div>
            </div>

          </div>
        </div>

        {/* FILTROS */}

        <div
          className="card"
          style={{ marginBottom: 16 }}
        >
          <div style={filtrosStyle}>

            <div>
              <label htmlFor="busqueda">
                Buscar usuario
              </label>

              <input
                id="busqueda"
                className="input"
                placeholder="Nombre, apellido o teléfono..."
                value={busqueda}
                onChange={(e) =>
                  setBusqueda(e.target.value)
                }
              />
            </div>

            <div>
              <label htmlFor="filtro-rol">
                Rol
              </label>

              <select
                id="filtro-rol"
                className="input"
                value={filtroRol}
                onChange={(e) =>
                  setFiltroRol(e.target.value)
                }
              >
                <option value="todos">
                  Todos los roles
                </option>

                {Object.entries(ROLES).map(
                  ([value, label]) => (
                    <option
                      key={value}
                      value={value}
                    >
                      {label}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label htmlFor="filtro-estado">
                Estado
              </label>

              <select
                id="filtro-estado"
                className="input"
                value={filtroEstado}
                onChange={(e) =>
                  setFiltroEstado(e.target.value)
                }
              >
                <option value="todos">
                  Todos
                </option>

                <option value="activo">
                  Activos
                </option>

                <option value="inactivo">
                  Inactivos
                </option>
              </select>
            </div>

          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              marginTop: 12,
            }}
          >
            <small style={textoSecundario}>
              Mostrando {usuariosFiltrados.length} de{" "}
              {usuarios.length} usuarios
            </small>

            <button
              className="btn"
              type="button"
              onClick={() => {
                setBusqueda("");
                setFiltroRol("todos");
                setFiltroEstado("todos");
              }}
            >
              Limpiar filtros
            </button>
          </div>
        </div>

        {/* ADVERTENCIA DE AUTORIZACIONES */}

        {errorAutorizaciones && (
          <div
            className="card"
            role="alert"
            style={{
              marginBottom: 16,
              border: "1px solid #d97706",
              color: "#92400e",
            }}
          >
            {errorAutorizaciones}
          </div>
        )}

        {/* TABLA DE USUARIOS */}

        <div
          className="card"
          style={{ overflowX: "auto" }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              minWidth: 850,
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
                  Autorizaciones
                </th>

                <th style={thStyle}>
                  Acción
                </th>
              </tr>
            </thead>

            <tbody>
              {usuariosFiltrados.map((usuario) => {
                const alcance =
                  obtenerAlcance(usuario);

                return (
                  <tr key={usuario.id}>

                    <td style={tdStyle}>
                      <strong>
                        {nombreCompleto(usuario)}
                      </strong>

                      {usuario.id === miPerfil.id && (
                        <div
                          style={{
                            fontSize: 12,
                            color: "#6b7280",
                            marginTop: 4,
                          }}
                        >
                          Tu usuario
                        </div>
                      )}
                    </td>

                    <td style={tdStyle}>
                      {usuario.telefono || "—"}
                    </td>

                    <td style={tdStyle}>
                      <span
                        style={{
                          fontWeight: 600,
                          color:
                            COLORES_ROL[usuario.role],
                        }}
                      >
                        {ROLES[usuario.role]}
                      </span>
                    </td>

                    <td style={tdStyle}>
                      <span
                        style={{
                          fontWeight: 600,
                          color: usuario.activo
                            ? "#15803d"
                            : "#dc2626",
                        }}
                      >
                        {usuario.activo
                          ? "Activo"
                          : "Inactivo"}
                      </span>
                    </td>

                    <td style={tdStyle}>
                      <span
                        style={{
                          display: "inline-block",
                          padding: "5px 10px",
                          borderRadius: 16,
                          fontSize: 12,
                          fontWeight: 600,
                          color: alcance.color,
                          background: alcance.fondo,
                        }}
                      >
                        {alcance.texto}
                      </span>
                    </td>

                    <td style={tdStyle}>
                      {puedeEditar(usuario) ? (
                        <button
                          className="btn"
                          type="button"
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
                            fontSize: 13,
                            color: "#6b7280",
                          }}
                        >
                          Protegido
                        </span>
                      )}
                    </td>

                  </tr>
                );
              })}
            </tbody>
          </table>

          {usuariosFiltrados.length === 0 && (
            <p
              style={{
                padding: "20px 0 4px",
                textAlign: "center",
                color: "#6b7280",
              }}
            >
              No se encontraron usuarios.
            </p>
          )}
        </div>

        {/* INFORMACIÓN DE SEGURIDAD */}

        <div
          className="card"
          style={{ marginTop: 16 }}
        >
          <strong>
            Control de acceso
          </strong>

          <p
            style={{
              margin: "8px 0 0",
              color: "#6b7280",
              fontSize: 14,
              lineHeight: 1.6,
            }}
          >
            Los técnicos y usuarios de consulta requieren
            autorización administrativa para acceder a
            clientes y establecimientos. El listado muestra
            las autorizaciones registradas. Su aplicación
            efectiva depende de las políticas de seguridad
            operativas.
          </p>

          {miPerfil.role === "administrador" && (
            <p
              style={{
                margin: "8px 0 0",
                color: "#6b7280",
                fontSize: 14,
              }}
            >
              Podés gestionar técnicos y usuarios de
              consulta. Los perfiles administrativos
              están protegidos.
            </p>
          )}
        </div>

      </main>
    </>
  );
}

// ==================================================
// ESTILOS
// ==================================================

const encabezadoStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  flexWrap: "wrap" as const,
  gap: 16,
  marginBottom: 20,
};

const textoSecundario = {
  margin: 0,
  color: "#6b7280",
};

const resumenStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(140px, 1fr))",
  gap: 20,
};

const numeroStyle = {
  fontSize: 26,
  fontWeight: 700,
  marginTop: 5,
};

const filtrosStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
  gap: 16,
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
