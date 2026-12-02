
"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Rol =
  | "dueno"
  | "administrador"
  | "tecnico"
  | "consulta";

const ROLES: { value: Rol; label: string }[] = [
  { value: "dueno", label: "Superadministrador" },
  { value: "administrador", label: "Administrador" },
  { value: "tecnico", label: "Técnico" },
  { value: "consulta", label: "Consulta" },
];

const DESCRIPCIONES: Record<Rol, string> = {
  dueno:
    "Control integral de la consultora, usuarios y configuración institucional.",

  administrador:
    "Gestión operativa integral y administración de usuarios técnicos y de consulta.",

  tecnico:
    "Intervención operativa limitada a los clientes y establecimientos autorizados.",

  consulta:
    "Acceso de solo lectura a los clientes y establecimientos autorizados.",
};

export default function NuevoUsuarioPage() {
  const router = useRouter();

  const [miRol, setMiRol] = useState<Rol | null>(null);

  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Rol>("tecnico");

  const [mostrarPassword, setMostrarPassword] =
    useState(false);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const rolesPermitidos = ROLES.filter(
    (rol) =>
      miRol === "dueno" ||
      (
        miRol === "administrador" &&
        ["tecnico", "consulta"].includes(rol.value)
      )
  );

  const requiereAutorizacion =
    role === "tecnico" || role === "consulta";

  useEffect(() => {
    let componenteActivo = true;

    async function cargarPermisos() {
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
          data: perfil,
          error: perfilError,
        } = await supabase
          .from("profiles")
          .select("role, activo")
          .eq("id", user.id)
          .single();

        if (!componenteActivo) return;

        if (
          perfilError ||
          !perfil ||
          !perfil.activo
        ) {
          router.replace("/dashboard");
          return;
        }

        const rolActual = perfil.role as Rol;

        if (
          rolActual !== "dueno" &&
          rolActual !== "administrador"
        ) {
          router.replace("/dashboard");
          return;
        }

        setMiRol(rolActual);
        setCargando(false);

      } catch (err) {
        console.error(err);

        if (componenteActivo) {
          setError(
            "No se pudieron verificar los permisos."
          );
          setCargando(false);
        }
      }
    }

    cargarPermisos();

    return () => {
      componenteActivo = false;
    };
  }, [router]);

  async function crearUsuario(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!miRol || guardando) return;

    setError("");

    if (!nombre.trim()) {
      setError("Ingresá el nombre.");
      return;
    }

    if (!email.trim() || !email.includes("@")) {
      setError("Ingresá un correo electrónico válido.");
      return;
    }

    if (password.length < 8) {
      setError(
        "La contraseña debe tener al menos 8 caracteres."
      );
      return;
    }

    if (
      !rolesPermitidos.some(
        (rol) => rol.value === role
      )
    ) {
      setError(
        "No tenés autorización para crear usuarios con ese rol."
      );
      return;
    }

    setGuardando(true);

    try {
      const supabase = createClient();

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session) {
        setError(
          "La sesión expiró. Volvé a iniciar sesión."
        );
        return;
      }

      const response = await fetch(
        "/api/usuarios",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization:
              `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            nombre: nombre.trim(),
            apellido: apellido.trim(),
            telefono: telefono.trim(),
            email: email.trim().toLowerCase(),
            password,
            role,
          }),
        }
      );

      const resultado = await response
        .json()
        .catch(() => null);

      if (!response.ok) {
        setError(
          resultado?.error ||
          "No se pudo crear el usuario."
        );
        return;
      }

      setPassword("");

      router.push("/usuarios");
      router.refresh();

    } catch (err) {
      console.error(err);

      setError(
        "No se pudo comunicar con el servidor."
      );

    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p style={{ margin: 0 }}>
              Verificando permisos...
            </p>
          </div>
        </main>
      </>
    );
  }

  if (!miRol) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <h2>Acceso restringido</h2>

            <p role="alert">
              {error ||
                "No tenés permisos para crear usuarios."}
            </p>

            <button
              className="btn"
              type="button"
              onClick={() => router.push("/dashboard")}
            >
              Volver al inicio
            </button>
          </div>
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
            <h1 style={{ marginBottom: 6 }}>
              Nuevo usuario
            </h1>

            <p
              style={{
                margin: 0,
                color: "#6b7280",
              }}
            >
              Crear una nueva cuenta de acceso.
            </p>
          </div>

          <button
            className="btn"
            type="button"
            disabled={guardando}
            onClick={() => router.push("/usuarios")}
          >
            Volver
          </button>
        </div>

        {/* MENSAJE DE ERROR */}

        {error && (
          <div
            className="card"
            role="alert"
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

        {/* FORMULARIO */}

        <div className="card">
          <h2 style={{ marginTop: 0 }}>
            Datos del usuario
          </h2>

          <form onSubmit={crearUsuario}>

            <fieldset
              disabled={guardando}
              style={{
                border: 0,
                padding: 0,
                margin: 0,
                minWidth: 0,
              }}
            >

              <div style={gridStyle}>

                <div>
                  <label htmlFor="nombre">
                    Nombre *
                  </label>

                  <input
                    id="nombre"
                    className="input"
                    value={nombre}
                    autoComplete="given-name"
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
                    value={apellido}
                    autoComplete="family-name"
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
                    autoComplete="tel"
                    onChange={(e) =>
                      setTelefono(e.target.value)
                    }
                  />
                </div>

                <div>
                  <label htmlFor="email">
                    Correo electrónico *
                  </label>

                  <input
                    id="email"
                    className="input"
                    type="email"
                    value={email}
                    autoComplete="off"
                    onChange={(e) =>
                      setEmail(e.target.value)
                    }
                    required
                  />
                </div>

                <div>
                  <label htmlFor="password">
                    Contraseña inicial *
                  </label>

                  <input
                    id="password"
                    className="input"
                    type={
                      mostrarPassword
                        ? "text"
                        : "password"
                    }
                    value={password}
                    minLength={8}
                    autoComplete="new-password"
                    onChange={(e) =>
                      setPassword(e.target.value)
                    }
                    required
                  />

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginTop: 8,
                    }}
                  >
                    <input
                      id="mostrar-password"
                      type="checkbox"
                      checked={mostrarPassword}
                      onChange={(e) =>
                        setMostrarPassword(
                          e.target.checked
                        )
                      }
                    />

                    <label
                      htmlFor="mostrar-password"
                      style={{
                        margin: 0,
                        fontSize: 13,
                        color: "#6b7280",
                      }}
                    >
                      Mostrar contraseña
                    </label>
                  </div>

                  <small
                    style={{
                      color: "#6b7280",
                      display: "block",
                      marginTop: 6,
                    }}
                  >
                    Mínimo 8 caracteres.
                  </small>
                </div>

                <div>
                  <label htmlFor="role">
                    Rol *
                  </label>

                  <select
                    id="role"
                    className="input"
                    value={role}
                    onChange={(e) =>
                      setRole(e.target.value as Rol)
                    }
                    required
                  >
                    {rolesPermitidos.map((rol) => (
                      <option
                        key={rol.value}
                        value={rol.value}
                      >
                        {rol.label}
                      </option>
                    ))}
                  </select>

                  <small
                    style={{
                      display: "block",
                      color: "#6b7280",
                      marginTop: 8,
                      lineHeight: 1.5,
                    }}
                  >
                    {DESCRIPCIONES[role]}
                  </small>
                </div>

              </div>

              {/* INFORMACIÓN DE AUTORIZACIONES */}

              <div
                style={{
                  marginTop: 24,
                  padding: 16,
                  border: "1px solid #e5e7eb",
                  borderRadius: 10,
                }}
              >
                <strong>
                  Alcance de acceso
                </strong>

                <div
                  style={{
                    marginTop: 10,
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <span
                    style={{
                      display: "inline-block",
                      padding: "5px 10px",
                      borderRadius: 20,
                      fontSize: 13,
                      fontWeight: 600,
                      background:
                        requiereAutorizacion
                          ? "#fef3c7"
                          : "#dcfce7",
                      color:
                        requiereAutorizacion
                          ? "#92400e"
                          : "#166534",
                    }}
                  >
                    {requiereAutorizacion
                      ? "Sin autorización asignada"
                      : "Acceso integral por rol"}
                  </span>
                </div>

                <p
                  style={{
                    margin: "10px 0 0",
                    color: "#6b7280",
                    fontSize: 14,
                    lineHeight: 1.6,
                  }}
                >
                  {requiereAutorizacion
                    ? "El usuario se creará sin autorizaciones registradas. El Administrador o Superadministrador deberá definir posteriormente su alcance de acceso."
                    : "El usuario dispondrá de las facultades correspondientes a su rol administrativo."}
                </p>

              </div>

              {/* ACCIONES */}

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
                    ? "Creando usuario..."
                    : "Crear usuario"}
                </button>

                <button
                  className="btn"
                  type="button"
                  disabled={guardando}
                  onClick={() =>
                    router.push("/usuarios")
                  }
                >
                  Cancelar
                </button>
              </div>

            </fieldset>
          </form>
        </div>
      </main>
    </>
  );
}

const gridStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(min(260px, 100%), 1fr))",
  gap: 20,
};
