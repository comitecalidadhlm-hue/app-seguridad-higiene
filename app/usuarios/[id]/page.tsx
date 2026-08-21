"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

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
};

export default function UsuarioDetallePage() {
  const params = useParams();
  const router = useRouter();

  const usuarioId = params.id as string;

  const [usuario, setUsuario] = useState<Perfil | null>(null);
  const [miPerfil, setMiPerfil] = useState<Perfil | null>(null);

  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [telefono, setTelefono] = useState("");
  const [role, setRole] = useState<Rol>("consulta");
  const [activo, setActivo] = useState(true);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  useEffect(() => {
    async function cargarDatos() {
      setCargando(true);
      setError("");

      const supabase = createClient();

      /*
       * USUARIO AUTENTICADO
       */

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.replace("/login");
        return;
      }

      /*
       * PERFIL DEL USUARIO ACTUAL
       */

      const {
        data: perfilActual,
        error: perfilActualError,
      } = await supabase
        .from("profiles")
        .select(`
          id,
          nombre,
          apellido,
          telefono,
          role,
          activo
        `)
        .eq("id", user.id)
        .single();

      if (perfilActualError || !perfilActual) {
        setError(
          "No se pudo determinar el perfil del usuario actual."
        );

        setCargando(false);
        return;
      }

      const perfil = perfilActual as Perfil;

      setMiPerfil(perfil);

      /*
       * CONTROL DE ACCESO
       */

      const puedeAdministrar =
        perfil.role === "dueno" ||
        perfil.role === "administrador";

      if (!puedeAdministrar) {
        router.replace("/dashboard");
        return;
      }

      /*
       * PERFIL A EDITAR
       */

      const {
        data: usuarioData,
        error: usuarioError,
      } = await supabase
        .from("profiles")
        .select(`
          id,
          nombre,
          apellido,
          telefono,
          role,
          activo
        `)
        .eq("id", usuarioId)
        .single();

      if (usuarioError || !usuarioData) {
        setError(
          usuarioError?.message ||
            "No se encontró el usuario."
        );

        setCargando(false);
        return;
      }

      const perfilUsuario = usuarioData as Perfil;

      /*
       * ADMINISTRADOR NO PUEDE ABRIR
       * UN SUPERADMINISTRADOR
       */

      if (
        perfil.role === "administrador" &&
        perfilUsuario.role === "dueno"
      ) {
        router.replace("/usuarios");
        return;
      }

      setUsuario(perfilUsuario);

      setNombre(perfilUsuario.nombre ?? "");
      setApellido(perfilUsuario.apellido ?? "");
      setTelefono(perfilUsuario.telefono ?? "");
      setRole(perfilUsuario.role);
      setActivo(perfilUsuario.activo);

      setCargando(false);
    }

    if (usuarioId) {
      cargarDatos();
    }
  }, [usuarioId, router]);

  /*
   * GUARDAR CAMBIOS
   */

  async function guardarCambios(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!usuario || !miPerfil) {
      return;
    }

    setError("");
    setMensaje("");

    /*
     * SEGURIDAD EN FRONTEND
     */

    if (
      miPerfil.role === "administrador" &&
      role === "dueno"
    ) {
      setError(
        "Un Administrador no puede asignar el rol Superadministrador."
      );

      return;
    }

    if (
      miPerfil.role === "administrador" &&
      usuario.role === "dueno"
    ) {
      setError(
        "Un Administrador no puede modificar un Superadministrador."
      );

      return;
    }

    if (!nombre.trim()) {
      setError("Ingresá el nombre.");
      return;
    }

    setGuardando(true);

    const supabase = createClient();

    const {
      data: actualizado,
      error: updateError,
    } = await supabase
      .from("profiles")
      .update({
        nombre: nombre.trim(),
        apellido:
          apellido.trim() || null,
        telefono:
          telefono.trim() || null,
        role,
        activo,
      })
      .eq("id", usuario.id)
      .select(`
        id,
        nombre,
        apellido,
        telefono,
        role,
        activo
      `)
      .single();

    if (updateError) {
      console.error(
        "Error al actualizar usuario:",
        updateError
      );

      setError(
        `No se pudo actualizar el usuario: ${updateError.message}`
      );

      setGuardando(false);
      return;
    }

    setUsuario(actualizado as Perfil);

    setMensaje(
      "Usuario actualizado correctamente."
    );

    setGuardando(false);
  }

  /*
   * ELIMINAR PERFIL
   *
   * Esto elimina el perfil, no todavía
   * la cuenta de auth.users.
   */

  async function eliminarPerfil() {
    if (
      !usuario ||
      !miPerfil ||
      guardando
    ) {
      return;
    }

    setError("");
    setMensaje("");

    /*
     * NO ELIMINARSE A UNO MISMO
     */

    if (usuario.id === miPerfil.id) {
      setError(
        "No podés eliminar tu propio perfil desde esta pantalla."
      );

      return;
    }

    /*
     * ADMIN NO TOCA SUPERADMIN
     */

    if (
      miPerfil.role === "administrador" &&
      usuario.role === "dueno"
    ) {
      setError(
        "Un Administrador no puede eliminar un Superadministrador."
      );

      return;
    }

    const confirmar =
      window.confirm(
        `¿Seguro que querés eliminar el perfil de ${nombreCompleto(
          usuario
        )}?`
      );

    if (!confirmar) {
      return;
    }

    setGuardando(true);

    const supabase = createClient();

    const {
      data: eliminado,
      error: deleteError,
    } = await supabase
      .from("profiles")
      .delete()
      .eq("id", usuario.id)
      .select("id");

    if (deleteError) {
      console.error(
        "Error al eliminar perfil:",
        deleteError
      );

      setError(
        `No se pudo eliminar el perfil: ${deleteError.message}`
      );

      setGuardando(false);
      return;
    }

    if (
      !eliminado ||
      eliminado.length === 0
    ) {
      setError(
        "Supabase no eliminó el perfil."
      );

      setGuardando(false);
      return;
    }

    router.push("/usuarios");
    router.refresh();
  }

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

  if (error && !usuario) {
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
            <p
              style={{
                color: "#dc2626",
                margin: 0,
              }}
            >
              {error}
            </p>
          </div>

          <button
            type="button"
            className="btn"
            style={{
              marginTop: 20,
            }}
            onClick={() =>
              router.push("/usuarios")
            }
          >
            Volver
          </button>
        </main>
      </>
    );
  }

  if (!usuario || !miPerfil) {
    return null;
  }

  const soySuperadmin =
    miPerfil.role === "dueno";

  return (
    <>
      <Nav />

      <main className="container">
        {/* ENCABEZADO */}

        <div
          style={{
            display: "flex",
            justifyContent:
              "space-between",
            alignItems:
              "flex-start",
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
              Usuario
            </h1>

            <p
              style={{
                margin: 0,
                color: "#6b7280",
              }}
            >
              {nombreCompleto(usuario)}
            </p>
          </div>

          <button
            className="btn"
            type="button"
            onClick={() =>
              router.push("/usuarios")
            }
          >
            Volver
          </button>
        </div>

        {/* MENSAJES */}

        {error && (
          <div
            className="card"
            style={{
              marginBottom: 20,
              border:
                "1px solid #dc2626",
              backgroundColor:
                "#fef2f2",
            }}
          >
            <p
              style={{
                color:
                  "#b91c1c",
                margin: 0,
              }}
            >
              {error}
            </p>
          </div>
        )}

        {mensaje && (
          <div
            className="card"
            style={{
              marginBottom: 20,
              border:
                "1px solid #16a34a",
              backgroundColor:
                "#f0fdf4",
            }}
          >
            <p
              style={{
                color:
                  "#166534",
                margin: 0,
              }}
            >
              {mensaje}
            </p>
          </div>
        )}

        {/* FORMULARIO */}

        <div className="card">
          <h2
            style={{
              marginTop: 0,
            }}
          >
            Datos del usuario
          </h2>

          <form
            onSubmit={
              guardarCambios
            }
          >
            <div style={gridStyle}>
              <div>
                <label>
                  Nombre *
                </label>

                <input
                  className="input"
                  type="text"
                  value={nombre}
                  onChange={(e) =>
                    setNombre(
                      e.target.value
                    )
                  }
                  required
                />
              </div>

              <div>
                <label>
                  Apellido
                </label>

                <input
                  className="input"
                  type="text"
                  value={apellido}
                  onChange={(e) =>
                    setApellido(
                      e.target.value
                    )
                  }
                />
              </div>

              <div>
                <label>
                  Teléfono
                </label>

                <input
                  className="input"
                  type="text"
                  value={telefono}
                  onChange={(e) =>
                    setTelefono(
                      e.target.value
                    )
                  }
                />
              </div>

              <div>
                <label>
                  Rol *
                </label>

                <select
                  className="input"
                  value={role}
                  onChange={(e) =>
                    setRole(
                      e.target
                        .value as Rol
                    )
                  }
                >
                  {soySuperadmin && (
                    <option value="dueno">
                      Superadministrador
                    </option>
                  )}

                  <option value="administrador">
                    Administrador
                  </option>

                  <option value="tecnico">
                    Técnico
                  </option>

                  <option value="consulta">
                    Consulta
                  </option>
                </select>
              </div>

              <div>
                <label>
                  Estado
                </label>

                <select
                  className="input"
                  value={
                    activo
                      ? "activo"
                      : "inactivo"
                  }
                  onChange={(e) =>
                    setActivo(
                      e.target.value ===
                        "activo"
                    )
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

            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginTop: 24,
              }}
            >
              <button
                className="btn"
                type="submit"
                disabled={guardando}
              >
                {guardando
                  ? "Guardando..."
                  : "Guardar cambios"}
              </button>

              {usuario.id !==
                miPerfil.id && (
                <button
                  className="btn"
                  type="button"
                  disabled={guardando}
                  onClick={
                    eliminarPerfil
                  }
                  style={{
                    backgroundColor:
                      "#b91c1c",
                  }}
                >
                  Eliminar perfil
                </button>
              )}
            </div>
          </form>
        </div>

        {/* INFORMACIÓN DE PERMISOS */}

        <div
          className="card"
          style={{
            marginTop: 20,
          }}
        >
          <h2
            style={{
              marginTop: 0,
            }}
          >
            Permisos
          </h2>

          <p
            style={{
              marginBottom: 0,
              color: "#6b7280",
            }}
          >
            {descripcionRol(role)}
          </p>
        </div>
      </main>
    </>
  );
}

function nombreCompleto(
  usuario: Perfil
) {
  const nombre =
    usuario.nombre?.trim() ?? "";

  const apellido =
    usuario.apellido?.trim() ?? "";

  return (
    `${nombre} ${apellido}`.trim() ||
    "Sin nombre"
  );
}

function descripcionRol(
  role: Rol
) {
  switch (role) {
    case "dueno":
      return "Acceso total a la aplicación, incluida Configuración y administración completa de usuarios y roles.";

    case "administrador":
      return "Puede administrar usuarios y roles operativos, clientes y gestión general, pero no puede modificar Superadministradores ni acceder a Configuración.";

    case "tecnico":
      return "Acceso operativo para trabajar con clientes, establecimientos, visitas, actividades, documentación, riesgos e informes.";

    case "consulta":
      return "Acceso de solo lectura a la información habilitada.";

    default:
      return "";
  }
}

const gridStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(240px, 1fr))",
  gap: 20,
};