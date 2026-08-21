"use client";

import {
  FormEvent,
  useState,
} from "react";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [error, setError] =
    useState("");

  const [cargando, setCargando] =
    useState(false);

  async function ingresar(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (cargando) {
      return;
    }

    setError("");
    setCargando(true);

    const form =
      new FormData(
        event.currentTarget
      );

    const email =
      String(
        form.get("email") || ""
      ).trim();

    const password =
      String(
        form.get("password") || ""
      );

    if (
      !email ||
      !password
    ) {
      setError(
        "Ingresá correo y contraseña."
      );

      setCargando(false);
      return;
    }

    const supabase =
      createClient();

    const {
      data,
      error:
        loginError,
    } =
      await supabase.auth.signInWithPassword(
        {
          email,
          password,
        }
      );

    if (loginError) {
      console.error(
        "Error de inicio de sesión:",
        loginError
      );

      setError(
        "Correo o contraseña incorrectos."
      );

      setCargando(false);
      return;
    }

    if (!data.session) {
      setError(
        "No se pudo iniciar la sesión."
      );

      setCargando(false);
      return;
    }

    router.replace(
      "/dashboard"
    );

    router.refresh();
  }

  return (
    <main
      className="container"
      style={{
        maxWidth: 440,
        minHeight:
          "100vh",
        display:
          "flex",
        alignItems:
          "center",
      }}
    >
      <div
        className="card"
        style={{
          width: "100%",
        }}
      >
        <div
          style={{
            marginBottom: 24,
          }}
        >
          <h1
            style={{
              marginBottom: 6,
            }}
          >
            Seguridad e Higiene
          </h1>

          <p
            style={{
              margin: 0,
              color:
                "#6b7280",
            }}
          >
            Ingresá con tu cuenta para acceder al sistema.
          </p>
        </div>

        <form
          onSubmit={
            ingresar
          }
        >
          <div
            style={
              campoStyle
            }
          >
            <label htmlFor="email">
              <strong>
                Correo
              </strong>
            </label>

            <input
              id="email"
              className="input"
              name="email"
              type="email"
              autoComplete="email"
              required
              disabled={
                cargando
              }
            />
          </div>

          <div
            style={
              campoStyle
            }
          >
            <label htmlFor="password">
              <strong>
                Contraseña
              </strong>
            </label>

            <input
              id="password"
              className="input"
              name="password"
              type="password"
              autoComplete="current-password"
              minLength={8}
              required
              disabled={
                cargando
              }
            />
          </div>

          {error && (
            <div
              style={{
                marginBottom: 18,
                padding: 12,
                border:
                  "1px solid #dc2626",
                borderRadius: 8,
                backgroundColor:
                  "#fef2f2",
              }}
            >
              <p
                style={{
                  margin: 0,
                  color:
                    "#b91c1c",
                }}
              >
                {error}
              </p>
            </div>
          )}

          <button
            className="btn"
            type="submit"
            disabled={
              cargando
            }
            style={{
              width:
                "100%",
            }}
          >
            {cargando
              ? "Ingresando..."
              : "Entrar"}
          </button>
        </form>
      </div>
    </main>
  );
}

const campoStyle = {
  display:
    "flex",

  flexDirection:
    "column" as const,

  gap: 8,

  marginBottom: 18,
};