"use client";

import {
  FormEvent,
  useState,
} from "react";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [supabase] = useState(() => createClient());

  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [mostrarPassword, setMostrarPassword] =
    useState(false);

  async function iniciarSesion(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (cargando) return;

    setCargando(true);
    setError("");

    const formulario = new FormData(
      event.currentTarget
    );

    const email = String(
      formulario.get("email") || ""
    ).trim().toLowerCase();

    const password = String(
      formulario.get("password") || ""
    );

    try {
      const {
        data,
        error: authError,
      } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (
        authError ||
        !data.session ||
        !data.user
      ) {
        throw new Error(
          "Correo electrónico o contraseña incorrectos."
        );
      }

      // Consultar las credenciales antes
      // de acceder a los módulos operativos.

      const {
        data: credencial,
        error: credencialError,
      } = await supabase
        .from("seguridad_credenciales")
        .select(`
          cambio_obligatorio,
          contraseña_provisoria_vence_en,
          operacion_en_curso
        `)
        .eq("usuario_id", data.user.id)
        .maybeSingle();

      if (credencialError) {
        throw new Error(
          "No se pudo verificar la seguridad de tu cuenta. Intentá nuevamente."
        );
      }

      // Bloquear operaciones interrumpidas
      // o todavía en ejecución.

      if (credencial?.operacion_en_curso) {
        throw new Error(
          "Tu cuenta tiene una operación de seguridad pendiente. Contactá al administrador."
        );
      }

      // Verificar si existe un cambio
      // obligatorio de contraseña.

      if (credencial?.cambio_obligatorio) {
        const fecha =
          credencial.contraseña_provisoria_vence_en;

        const vencimiento = fecha
          ? new Date(fecha).getTime()
          : NaN;

        if (
          !Number.isFinite(vencimiento) ||
          vencimiento <= Date.now()
        ) {
          throw new Error(
            "Tu contraseña provisoria venció. Solicitá una nueva al administrador."
          );
        }

        router.replace("/cambiar-password");
        router.refresh();

        return;
      }

      // Verificar la habilitación efectiva
      // de la sesión en Supabase.

      const {
        data: habilitado,
        error: habilitacionError,
      } = await supabase.rpc(
        "credenciales_habilitadas"
      );

      if (habilitacionError) {
        throw new Error(
          "No se pudo verificar la habilitación de tu cuenta."
        );
      }

      if (habilitado !== true) {
        throw new Error(
          "Tu cuenta o sesión no está habilitada. Contactá al administrador."
        );
      }

      // Verificar el perfil del usuario.

      const {
        data: perfil,
        error: perfilError,
      } = await supabase
        .from("profiles")
        .select("id, role, activo")
        .eq("id", data.user.id)
        .single();

      if (
        perfilError ||
        !perfil ||
        perfil.activo !== true
      ) {
        throw new Error(
          "Tu perfil no está habilitado para acceder."
        );
      }

      const rolesValidos = [
        "dueno",
        "administrador",
        "tecnico",
        "consulta",
      ];

      if (!rolesValidos.includes(perfil.role)) {
        throw new Error(
          "Tu cuenta no tiene un rol válido."
        );
      }

      // Acceso autorizado.

      router.replace("/dashboard");
      router.refresh();

    } catch (e) {
      try {
        await supabase.auth.signOut({
          scope: "local",
        });
      } catch {
        // Las políticas RLS mantienen
        // restringido el acceso a los datos.
      }

      setError(
        e instanceof Error
          ? e.message
          : "No se pudo iniciar sesión."
      );

    } finally {
      setCargando(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: "#f1f5f9",
        boxSizing: "border-box",
      }}
    >
      <section
        className="card"
        style={{
          width: "100%",
          maxWidth: 440,
          padding: 30,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            textAlign: "center",
            marginBottom: 28,
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: 60,
              height: 60,
              margin: "0 auto 16px",
              borderRadius: 16,
              background: "#e2e8f0",
              display: "grid",
              placeItems: "center",
              fontSize: 28,
            }}
          >
            🔒
          </div>

          <h1
            style={{
              fontSize: 25,
              margin: "0 0 8px",
            }}
          >
            Seguridad e Higiene
          </h1>

          <p
            style={{
              color: "#64748b",
              fontSize: 14,
              margin: 0,
            }}
          >
            Sistema de gestión integral
          </p>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              background: "#fee2e2",
              color: "#991b1b",
              padding: 13,
              borderRadius: 8,
              fontSize: 13,
              lineHeight: 1.6,
              marginBottom: 20,
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={iniciarSesion}>
          <div style={campoStyle}>
            <label htmlFor="email">
              Correo electrónico
            </label>

            <input
              id="email"
              name="email"
              type="email"
              className="input"
              autoComplete="username"
              placeholder="usuario@correo.com"
              disabled={cargando}
              required
              style={inputStyle}
            />
          </div>

          <div style={campoStyle}>
            <label htmlFor="password">
              Contraseña
            </label>

            <input
              id="password"
              name="password"
              type={
                mostrarPassword
                  ? "text"
                  : "password"
              }
              className="input"
              autoComplete="current-password"
              placeholder="Ingresá tu contraseña"
              disabled={cargando}
              required
              style={inputStyle}
            />
          </div>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 13,
              marginBottom: 22,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={mostrarPassword}
              disabled={cargando}
              onChange={(e) =>
                setMostrarPassword(
                  e.target.checked
                )
              }
            />

            Mostrar contraseña
          </label>

          <button
            className="btn btn-primary"
            type="submit"
            disabled={cargando}
            style={{
              width: "100%",
              padding: 12,
              fontWeight: 600,
            }}
          >
            {cargando
              ? "Verificando acceso..."
              : "Ingresar"}
          </button>
        </form>

        <div
          style={{
            borderTop: "1px solid #e2e8f0",
            marginTop: 24,
            paddingTop: 18,
            textAlign: "center",
          }}
        >
          <strong style={{ fontSize: 13 }}>
            ¿Olvidaste tu contraseña?
          </strong>

          <p
            style={{
              color: "#64748b",
              fontSize: 12,
              lineHeight: 1.6,
              margin: "8px 0 0",
            }}
          >
            Contactá al administrador del sistema
            para solicitar una contraseña provisoria.
          </p>
        </div>
      </section>
    </main>
  );
}

const campoStyle = {
  display: "flex",
  flexDirection: "column" as const,
  gap: 8,
  marginBottom: 18,
  fontSize: 13,
  fontWeight: 600,
};

const inputStyle = {
  width: "100%",
  padding: 11,
  boxSizing: "border-box" as const,
};
