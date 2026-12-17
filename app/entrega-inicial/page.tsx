"use client";

import {
  useEffect,
  useState,
} from "react";

import { createClient } from "@/lib/supabase";

export default function EntregaInicial() {
  const [supabase] = useState(
    () => createClient()
  );

  const [autorizado, setAutorizado] =
    useState(false);

  const [verificando, setVerificando] =
    useState(true);

  const [password, setPassword] =
    useState("");

  const [confirmacion, setConfirmacion] =
    useState("");

  const [mostrar, setMostrar] =
    useState(false);

  const [cargando, setCargando] =
    useState(false);

  const [completado, setCompletado] =
    useState(false);

  const [error, setError] =
    useState("");

  useEffect(() => {
    let activo = true;

    async function verificar() {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError || !user) {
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
          activo &&
          !perfilError &&
          perfil?.role === "dueno" &&
          perfil?.activo === true
        ) {
          setAutorizado(true);
        }

      } catch {
        if (activo) {
          setError(
            "No se pudo verificar el acceso."
          );
        }

      } finally {
        if (activo) {
          setVerificando(false);
        }
      }
    }

    void verificar();

    return () => {
      activo = false;
    };

  }, [supabase]);

  const requisitos = [
    {
      texto: "Entre 16 y 64 caracteres",
      valido:
        password.length >= 16 &&
        password.length <= 64,
    },
    {
      texto: "Máximo 72 bytes",
      valido:
        new TextEncoder().encode(password)
          .length <= 72,
    },
    {
      texto: "Una letra mayúscula",
      valido: /[A-Z]/.test(password),
    },
    {
      texto: "Una letra minúscula",
      valido: /[a-z]/.test(password),
    },
    {
      texto: "Un número",
      valido: /[0-9]/.test(password),
    },
    {
      texto: "Un carácter especial",
      valido:
        /[^A-Za-z0-9\s]/.test(password),
    },
    {
      texto: "Las contraseñas coinciden",
      valido:
        password.length > 0 &&
        password === confirmacion,
    },
  ];

  const passwordValida =
    requisitos.every((r) => r.valido);

  async function establecerPassword() {
    if (
      !autorizado ||
      !passwordValida ||
      cargando ||
      completado
    ) {
      return;
    }

    const confirmado = window.confirm(
      "¿Confirmás establecer esta contraseña para Diego Lucero? Asegurate de haberla guardado previamente."
    );

    if (!confirmado) return;

    setCargando(true);
    setError("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        throw new Error(
          "No hay una sesión válida."
        );
      }

      const respuesta = await fetch(
        "/api/usuarios/entrega-inicial",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",

            Authorization:
              `Bearer ${session.access_token}`,
          },

          body: JSON.stringify({
            confirmacion:
              "ENTREGA DEFINITIVA",

            password,

            confirmacion_password:
              confirmacion,
          }),

          cache: "no-store",
        }
      );

      const datos =
        await respuesta.json();

      if (
        !respuesta.ok ||
        !datos.ok
      ) {
        throw new Error(
          datos.error ||
          "No se pudo completar la operación."
        );
      }

      setPassword("");
      setConfirmacion("");
      setCompletado(true);

    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Error inesperado."
      );

    } finally {
      setCargando(false);
    }
  }

  const estiloInput = {
    width: "100%",
    padding: "11px 12px",
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    marginTop: 6,
    marginBottom: 14,
    boxSizing: "border-box" as const,
    fontSize: 15,
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f1f5f9",
        padding: 24,
        boxSizing: "border-box",
      }}
    >
      <section
        style={{
          width: "100%",
          maxWidth: 480,
          padding: 28,
          borderRadius: 16,
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          boxSizing: "border-box",
        }}
      >
        <h2>Entrega inicial</h2>

        {verificando ? (
          <p>Verificando autorización...</p>
        ) : !autorizado ? (
          <p style={{ color: "#b91c1c" }}>
            Acceso reservado al
            Superadministrador.
          </p>
        ) : (
          <>
            <p>
              Establecimiento excepcional
              de contraseña.
            </p>

            <hr />

            <p>
              <strong>Usuario:</strong>
              {" "}Diego Lucero
            </p>

            <p>
              <strong>Correo:</strong>
              {" "}dlconsultora.asesor@gmail.com
            </p>

            <p>
              <strong>Rol:</strong>
              {" "}Administrador
            </p>

            {!completado && (
              <>
                <div
                  style={{
                    padding: 12,
                    background: "#fff7ed",
                    border: "1px solid #fed7aa",
                    borderRadius: 8,
                    marginBottom: 18,
                    fontSize: 13,
                  }}
                >
                  Generá y guardá previamente
                  una contraseña segura.
                  No dependas de que esta
                  pantalla permanezca abierta.
                </div>

                <label>
                  Nueva contraseña

                  <input
                    type={
                      mostrar
                        ? "text"
                        : "password"
                    }
                    autoComplete="new-password"
                    value={password}
                    disabled={cargando}
                    onChange={(e) =>
                      setPassword(e.target.value)
                    }
                    style={estiloInput}
                  />
                </label>

                <label>
                  Confirmar contraseña

                  <input
                    type={
                      mostrar
                        ? "text"
                        : "password"
                    }
                    autoComplete="new-password"
                    value={confirmacion}
                    disabled={cargando}
                    onChange={(e) =>
                      setConfirmacion(
                        e.target.value
                      )
                    }
                    style={estiloInput}
                  />
                </label>

                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 13,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={mostrar}
                    onChange={(e) =>
                      setMostrar(e.target.checked)
                    }
                  />

                  Mostrar contraseña
                </label>

                <div
                  style={{
                    marginTop: 16,
                    marginBottom: 20,
                    fontSize: 13,
                  }}
                >
                  {requisitos.map((r) => (
                    <div
                      key={r.texto}
                      style={{
                        color: r.valido
                          ? "#15803d"
                          : "#64748b",

                        marginBottom: 5,
                      }}
                    >
                      {r.valido ? "✓" : "○"}
                      {" "}{r.texto}
                    </div>
                  ))}
                </div>

                <button
                  className="btn btn-primary"
                  disabled={
                    !passwordValida ||
                    cargando
                  }
                  onClick={establecerPassword}
                >
                  {cargando
                    ? "Procesando..."
                    : "Establecer contraseña"}
                </button>
              </>
            )}

            {completado && (
              <div
                role="status"
                style={{
                  marginTop: 20,
                  padding: 16,
                  border: "1px solid #bbf7d0",
                  borderRadius: 10,
                  background: "#f0fdf4",
                  color: "#166534",
                }}
              >
                <strong>
                  Contraseña establecida
                  correctamente.
                </strong>

                <p>
                  Diego ya puede intentar
                  ingresar con la contraseña
                  que estableciste.
                </p>

                <a href="/dashboard">
                  Volver al inicio
                </a>
              </div>
            )}
          </>
        )}

        {error && (
          <p
            role="alert"
            style={{
              color: "#b91c1c",
              marginTop: 16,
            }}
          >
            {error}
          </p>
        )}
      </section>
    </main>
  );
}
