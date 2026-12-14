
"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import { Nav } from "@/components/Nav";
import AutorizacionesUsuario from "@/components/AutorizacionesUsuario";
import SeguridadCredenciales from "@/components/SeguridadCredenciales";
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
};

const CAMPOS =
  "id, nombre, apellido, telefono, role, activo";

const ROLES: Record<Rol, string> = {
  dueno: "Superadministrador",
  administrador: "Administrador",
  tecnico: "Técnico",
  consulta: "Consulta",
};

function nombreCompleto(usuario: Perfil) {
  return (
    `${usuario.nombre ?? ""} ${usuario.apellido ?? ""}`.trim() ||
    "Sin nombre"
  );
}

function puedeAdministrar(perfil: Perfil) {
  return (
    perfil.activo &&
    ["dueno", "administrador"].includes(perfil.role)
  );
}

function puedeEditar(gestor: Perfil, destino: Perfil) {
  if (!puedeAdministrar(gestor)) return false;

  if (gestor.role === "dueno") return true;

  return (
    gestor.id !== destino.id &&
    ["tecnico", "consulta"].includes(destino.role)
  );
}

function descripcionRol(rol: Rol) {
  switch (rol) {
    case "dueno":
      return "Acceso integral a la aplicación, configuración institucional y administración de usuarios.";

    case "administrador":
      return "Gestión administrativa general, administración de usuarios operativos y otorgamiento de autorizaciones.";

    case "tecnico":
      return "Intervención operativa exclusivamente sobre clientes y establecimientos autorizados, según las políticas de seguridad aplicables.";

    case "consulta":
      return "Acceso de solo lectura a la información expresamente autorizada.";

    default:
      return "";
  }
}

export default function UsuarioDetallePage() {
  const params = useParams();
  const router = useRouter();

  const usuarioId = params.id as string;

  const [usuario, setUsuario] =
    useState<Perfil | null>(null);

  const [miPerfil, setMiPerfil] =
    useState<Perfil | null>(null);

  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [telefono, setTelefono] = useState("");
  const [role, setRole] = useState<Rol>("consulta");
  const [activo, setActivo] = useState(true);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  // ================================================
  // CARGA DEL USUARIO Y CONTROL DE ACCESO
  // ================================================

  useEffect(() => {
    let vigente = true;

    async function cargarDatos() {
      setCargando(true);
      setError("");
      setMensaje("");
      setUsuario(null);
      setMiPerfil(null);

      try {
        const supabase = createClient();

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!vigente) return;

        if (userError || !user) {
          router.replace("/login");
          return;
        }

        const {
          data: perfilActual,
          error: perfilError,
        } = await supabase
          .from("profiles")
          .select(CAMPOS)
          .eq("id", user.id)
          .single();

        if (!vigente) return;

        if (perfilError || !perfilActual) {
          throw new Error(
            "No se pudo determinar el perfil actual."
          );
        }

        const gestor = perfilActual as Perfil;

        if (!puedeAdministrar(gestor)) {
          router.replace("/dashboard");
          return;
        }

        const {
          data: usuarioData,
          error: usuarioError,
        } = await supabase
          .from("profiles")
          .select(CAMPOS)
          .eq("id", usuarioId)
          .single();

        if (!vigente) return;

        if (usuarioError || !usuarioData) {
          throw new Error(
            usuarioError?.message ||
              "No se encontró el usuario."
          );
        }

        const destino = usuarioData as Perfil;

        if (!puedeEditar(gestor, destino)) {
          router.replace("/usuarios");
          return;
        }

        setMiPerfil(gestor);
        setUsuario(destino);

        setNombre(destino.nombre ?? "");
        setApellido(destino.apellido ?? "");
        setTelefono(destino.telefono ?? "");
        setRole(destino.role);
        setActivo(destino.activo);

      } catch (err) {
        if (vigente) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo cargar el usuario."
          );
        }
      } finally {
        if (vigente) {
          setCargando(false);
        }
      }
    }

    if (usuarioId) {
      cargarDatos();
    }

    return () => {
      vigente = false;
    };
  }, [usuarioId, router]);

  // ================================================
  // VERIFICACIÓN DE CAMBIOS PENDIENTES
  // ================================================

  const cambiosPendientes = usuario
    ? nombre.trim() !== (usuario.nombre ?? "") ||
      apellido.trim() !== (usuario.apellido ?? "") ||
      telefono.trim() !== (usuario.telefono ?? "") ||
      role !== usuario.role ||
      activo !== usuario.activo
    : false;

  // ================================================
  // GUARDAR CAMBIOS
  // ================================================

  async function guardarCambios(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!usuario || !miPerfil || guardando) {
      return;
    }

    setError("");
    setMensaje("");

    if (!nombre.trim()) {
      setError("Ingresá el nombre.");
      return;
    }

    setGuardando(true);

    try {
      const supabase = createClient();

      // Verificar nuevamente la sesión y los permisos.

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error(
          "La sesión expiró. Volvé a iniciar sesión."
        );
      }

      const {
        data: gestorData,
        error: gestorError,
      } = await supabase
        .from("profiles")
        .select(CAMPOS)
        .eq("id", user.id)
        .single();

      if (gestorError || !gestorData) {
        throw new Error(
          "No se pudieron verificar los permisos actuales."
        );
      }

      const gestor = gestorData as Perfil;

      const {
        data: destinoData,
        error: destinoError,
      } = await supabase
        .from("profiles")
        .select(CAMPOS)
        .eq("id", usuario.id)
        .single();

      if (destinoError || !destinoData) {
        throw new Error(
          "No se pudo verificar el usuario a modificar."
        );
      }

      const destino = destinoData as Perfil;

      if (!puedeEditar(gestor, destino)) {
        throw new Error(
          "No tenés autorización para modificar este usuario."
        );
      }

      if (
        gestor.role === "administrador" &&
        !["tecnico", "consulta"].includes(role)
      ) {
        throw new Error(
          "Un Administrador solo puede asignar roles Técnico o Consulta."
        );
      }

      if (
        gestor.id === destino.id &&
        (
          role !== destino.role ||
          activo !== destino.activo
        )
      ) {
        throw new Error(
          "No podés modificar tu propio rol ni desactivar tu cuenta."
        );
      }

      if (
        destino.role !== usuario.role ||
        destino.activo !== usuario.activo
      ) {
        throw new Error(
          "El usuario fue modificado durante la edición. Actualizá la pantalla antes de continuar."
        );
      }

      if (
        role !== destino.role &&
        !window.confirm(
          `¿Confirmás el cambio de rol a ${ROLES[role]}?`
        )
      ) {
        return;
      }

      if (
        destino.activo &&
        !activo &&
        !window.confirm(
          "¿Confirmás la desactivación del usuario?"
        )
      ) {
        return;
      }

      if (
        !destino.activo &&
        activo &&
        !window.confirm(
          "¿Confirmás la reactivación del usuario? Revisá también sus autorizaciones vigentes."
        )
      ) {
        return;
      }

      const {
        data: actualizado,
        error: updateError,
      } = await supabase
        .from("profiles")
        .update({
          nombre: nombre.trim(),
          apellido: apellido.trim() || null,
          telefono: telefono.trim() || null,
          role,
          activo,
        })
        .eq("id", destino.id)
        .eq("role", destino.role)
        .eq("activo", destino.activo)
        .select(CAMPOS)
        .single();

      if (updateError || !actualizado) {
        throw new Error(
          updateError?.message ||
            "No se pudo actualizar el usuario."
        );
      }

      const perfilActualizado = actualizado as Perfil;

      setUsuario(perfilActualizado);
      setNombre(perfilActualizado.nombre ?? "");
      setApellido(perfilActualizado.apellido ?? "");
      setTelefono(perfilActualizado.telefono ?? "");
      setRole(perfilActualizado.role);
      setActivo(perfilActualizado.activo);

      if (gestor.id === perfilActualizado.id) {
        setMiPerfil(perfilActualizado);
      } else {
        setMiPerfil(gestor);
      }

      setMensaje(
        "Usuario actualizado correctamente."
      );

    } catch (err) {
      console.error(err);

      setError(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar el usuario."
      );
    } finally {
      setGuardando(false);
    }
  }

  // ================================================
  // RESTABLECER FORMULARIO
  // ================================================

  function restablecerFormulario() {
    if (!usuario) return;

    setNombre(usuario.nombre ?? "");
    setApellido(usuario.apellido ?? "");
    setTelefono(usuario.telefono ?? "");
    setRole(usuario.role);
    setActivo(usuario.activo);

    setError("");
    setMensaje("");
  }

  function volver() {
    if (
      cambiosPendientes &&
      !window.confirm(
        "Hay cambios sin guardar. ¿Querés salir igualmente?"
      )
    ) {
      return;
    }

    router.push("/usuarios");
  }

  // ================================================
  // ESTADO DE CARGA
  // ================================================

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p style={{ margin: 0 }}>
              Cargando usuario...
            </p>
          </div>
        </main>
      </>
    );
  }

  // ================================================
  // ACCESO NO DISPONIBLE
  // ================================================

  if (!usuario || !miPerfil) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <h2 style={{ marginTop: 0 }}>
              Usuario no disponible
            </h2>

            <p role="alert" style={{ color: "#b91c1c" }}>
              {error ||
                "No tenés autorización para acceder."}
            </p>

            <button
              className="btn"
              type="button"
              onClick={() => router.push("/usuarios")}
            >
              Volver
            </button>
          </div>
        </main>
      </>
    );
  }

  const soySuperadmin = miPerfil.role === "dueno";

  const esMiUsuario = miPerfil.id === usuario.id;

  const esOperativo =
    ["tecnico", "consulta"].includes(usuario.role);

  // ================================================
  // INTERFAZ PRINCIPAL
  // ================================================

  return (
    <>
      <Nav />

      <main className="container">

        {/* ENCABEZADO */}

        <div style={encabezadoStyle}>
          <div>
            <h1 style={{ marginBottom: 6 }}>
              Usuario
            </h1>

            <p style={secundario}>
              {nombreCompleto(usuario)}
            </p>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                marginTop: 12,
              }}
            >
              <span style={etiquetaRol}>
                {ROLES[usuario.role]}
              </span>

              <span
                style={{
                  ...etiquetaRol,
                  background: usuario.activo
                    ? "#dcfce7"
                    : "#f3f4f6",
                  color: usuario.activo
                    ? "#166534"
                    : "#64748b",
                }}
              >
                {usuario.activo ? "Activo" : "Inactivo"}
              </span>

              {esMiUsuario && (
                <span style={etiquetaRol}>
                  Tu usuario
                </span>
              )}
            </div>
          </div>

          <button
            className="btn"
            type="button"
            disabled={guardando}
            onClick={volver}
          >
            Volver
          </button>
        </div>

        {/* MENSAJES */}

        {error && (
          <div
            className="card"
            role="alert"
            style={{
              marginBottom: 16,
              border: "1px solid #dc2626",
              color: "#b91c1c",
              background: "#fef2f2",
            }}
          >
            {error}
          </div>
        )}

        {mensaje && (
          <div
            className="card"
            role="status"
            style={{
              marginBottom: 16,
              border: "1px solid #16a34a",
              color: "#166534",
              background: "#f0fdf4",
            }}
          >
            {mensaje}
          </div>
        )}

        {/* DATOS DEL USUARIO */}

        <section className="card">
          <h2 style={{ marginTop: 0 }}>
            Datos del usuario
          </h2>

          <form onSubmit={guardarCambios}>
            <div style={gridStyle}>

              <div>
                <label htmlFor="nombre">
                  Nombre *
                </label>

                <input
                  id="nombre"
                  className="input"
                  type="text"
                  value={nombre}
                  disabled={guardando}
                  onChange={(e) =>
                    setNombre(e.target.value)
                  }
                  required
                />
              </div>

              <div>
                <label htmlFor="apellido">
                  Apellido
                </label>

                <input
                  id="apellido"
                  className="input"
                  type="text"
                  value={apellido}
                  disabled={guardando}
                  onChange={(e) =>
                    setApellido(e.target.value)
                  }
                />
              </div>

              <div>
                <label htmlFor="telefono">
                  Teléfono
                </label>

                <input
                  id="telefono"
                  className="input"
                  type="tel"
                  value={telefono}
                  disabled={guardando}
                  onChange={(e) =>
                    setTelefono(e.target.value)
                  }
                />
              </div>

              <div>
                <label htmlFor="rol">
                  Rol *
                </label>

                <select
                  id="rol"
                  className="input"
                  value={role}
                  disabled={guardando || esMiUsuario}
                  onChange={(e) =>
                    setRole(e.target.value as Rol)
                  }
                >
                  {soySuperadmin && (
                    <>
                      <option value="dueno">
                        Superadministrador
                      </option>

                      <option value="administrador">
                        Administrador
                      </option>
                    </>
                  )}

                  <option value="tecnico">
                    Técnico
                  </option>

                  <option value="consulta">
                    Consulta
                  </option>
                </select>
              </div>

              <div>
                <label htmlFor="estado">
                  Estado
                </label>

                <select
                  id="estado"
                  className="input"
                  value={activo ? "activo" : "inactivo"}
                  disabled={guardando || esMiUsuario}
                  onChange={(e) =>
                    setActivo(e.target.value === "activo")
                  }
                >
                  <option value="activo">
                    Activo
                  </option>

                  <option value="inactivo">
                    Inactivo
                  </option>
                </select>
              </div>

            </div>

            {esMiUsuario && (
              <p style={secundario}>
                Por seguridad, no podés modificar tu propio
                rol ni desactivar tu cuenta.
              </p>
            )}

            {!activo && (
              <div style={advertenciaStyle}>
                La desactivación conserva el perfil, las
                autorizaciones y el historial del usuario.
                El bloqueo efectivo de los registros depende
                de las políticas de seguridad del sistema.
              </div>
            )}

            {role !== usuario.role && (
              <div style={advertenciaStyle}>
                El cambio de rol puede modificar el alcance
                de acceso del usuario. Revisá las
                autorizaciones después de guardar.
              </div>
            )}

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
                marginTop: 24,
              }}
            >
              <button
                className="btn"
                type="submit"
                disabled={guardando || !cambiosPendientes}
              >
                {guardando
                  ? "Guardando..."
                  : "Guardar cambios"}
              </button>

              {cambiosPendientes && (
                <button
                  className="btn"
                  type="button"
                  disabled={guardando}
                  onClick={restablecerFormulario}
                >
                  Descartar cambios
                </button>
              )}
            </div>
          </form>
        </section>

        {/* INFORMACIÓN DEL ROL */}

        <section
          className="card"
          style={{ marginTop: 20 }}
        >
          <h2 style={{ marginTop: 0 }}>
            Permisos del rol
          </h2>

          <strong>{ROLES[usuario.role]}</strong>

          <p
            style={{
              ...secundario,
              marginBottom: 0,
              marginTop: 8,
            }}
          >
            {descripcionRol(usuario.role)}
          </p>

          {esOperativo && (
            <p
              style={{
                ...secundario,
                marginBottom: 0,
                marginTop: 10,
              }}
            >
              Requiere autorización administrativa expresa.
              El rol por sí solo no otorga acceso integral.
            </p>
          )}
        </section>

        {/* SEGURIDAD Y CREDENCIALES */}

        {!esMiUsuario &&
          usuario.role !== "dueno" &&
          (soySuperadmin || esOperativo) && (
            <SeguridadCredenciales
              key={`${usuario.id}-${usuario.role}-${usuario.activo}`}
              usuarioId={usuario.id}
              usuarioNombre={nombreCompleto(usuario)}
              usuarioRol={usuario.role}
              usuarioActivo={usuario.activo}
              deshabilitado={cambiosPendientes || guardando}
            />
          )}

        {/* AUTORIZACIONES INDIVIDUALES */}

        {!esMiUsuario && (
          <>
            {cambiosPendientes || guardando ? (
              <section
                className="card"
                style={{ marginTop: 20 }}
              >
                <h2 style={{ marginTop: 0 }}>
                  Autorizaciones de acceso
                </h2>

                <p style={secundario}>
                  Guardá o descartá los cambios del perfil
                  antes de gestionar sus autorizaciones.
                </p>
              </section>
            ) : (
              <AutorizacionesUsuario
                key={`${usuario.id}-${usuario.role}-${usuario.activo}`}
                usuarioId={usuario.id}
                rol={usuario.role}
                activo={usuario.activo}
              />
            )}
          </>
        )}

      </main>
    </>
  );
}

// ================================================
// ESTILOS
// ================================================

const encabezadoStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  flexWrap: "wrap" as const,
  gap: 16,
  marginBottom: 20,
};

const gridStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(min(240px, 100%), 1fr))",
  gap: 20,
};

const secundario = {
  margin: 0,
  color: "#64748b",
  fontSize: 14,
  lineHeight: 1.6,
};

const etiquetaRol = {
  display: "inline-block",
  background: "#dbeafe",
  color: "#1d4ed8",
  borderRadius: 16,
  padding: "5px 10px",
  fontSize: 12,
  fontWeight: 600,
};

const advertenciaStyle = {
  marginTop: 16,
  padding: 14,
  background: "#fffbeb",
  color: "#92400e",
  border: "1px solid #fde68a",
  borderRadius: 8,
  fontSize: 13,
  lineHeight: 1.6,
};
