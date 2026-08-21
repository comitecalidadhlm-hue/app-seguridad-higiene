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

export default function NuevoUsuarioPage() {
  const router = useRouter();

  const [miRol, setMiRol] = useState<Rol | null>(null);

  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Rol>("tecnico");

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function cargarPermisos() {
      const supabase = createClient();

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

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
    }

    cargarPermisos();
  }, [router]);

  async function crearUsuario(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!miRol || guardando) {
      return;
    }

    setError("");

    if (!nombre.trim()) {
      setError("Ingresá el nombre.");
      return;
    }

    if (!email.trim()) {
      setError("Ingresá el correo electrónico.");
      return;
    }

    if (password.length < 8) {
      setError(
        "La contraseña debe tener al menos 8 caracteres."
      );
      return;
    }

    if (
      miRol === "administrador" &&
      role === "dueno"
    ) {
      setError(
        "Un Administrador no puede crear un Superadministrador."
      );
      return;
    }

    setGuardando(true);

    const supabase = createClient();

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (
      sessionError ||
      !session
    ) {
      setError(
        "La sesión expiró. Volvé a iniciar sesión."
      );
      setGuardando(false);
      return;
    }

    try {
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

      const resultado =
        await response.json();

      if (!response.ok) {
        setError(
          resultado.error ||
            "No se pudo crear el usuario."
        );
        setGuardando(false);
        return;
      }

      router.push("/usuarios");
      router.refresh();
    } catch (error) {
      console.error(error);

      setError(
        "No se pudo comunicar con el servidor."
      );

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
              Cargando...
            </p>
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
            onClick={() =>
              router.push("/usuarios")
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
          <h2 style={{ marginTop: 0 }}>
            Datos del usuario
          </h2>

          <form onSubmit={crearUsuario}>
            <div style={gridStyle}>
              <div>
                <label>
                  Nombre *
                </label>

                <input
                  className="input"
                  value={nombre}
                  onChange={(e) =>
                    setNombre(e.target.value)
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
                  value={apellido}
                  onChange={(e) =>
                    setApellido(e.target.value)
                  }
                />
              </div>

              <div>
                <label>
                  Teléfono
                </label>

                <input
                  className="input"
                  value={telefono}
                  onChange={(e) =>
                    setTelefono(e.target.value)
                  }
                />
              </div>

              <div>
                <label>
                  Correo *
                </label>

                <input
                  className="input"
                  type="email"
                  value={email}
                  onChange={(e) =>
                    setEmail(e.target.value)
                  }
                  required
                />
              </div>

              <div>
                <label>
                  Contraseña inicial *
                </label>

                <input
                  className="input"
                  type="password"
                  value={password}
                  minLength={8}
                  onChange={(e) =>
                    setPassword(e.target.value)
                  }
                  required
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
                      e.target.value as Rol
                    )
                  }
                >
                  {miRol === "dueno" && (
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
            </div>

            <div
              style={{
                display: "flex",
                gap: 10,
                marginTop: 24,
              }}
            >
              <button
                className="btn"
                type="submit"
                disabled={guardando}
              >
                {guardando
                  ? "Creando..."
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
          </form>
        </div>
      </main>
    </>
  );
}

const gridStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(260px, 1fr))",
  gap: 20,
};