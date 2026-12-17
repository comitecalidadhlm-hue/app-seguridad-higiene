"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase";

export default function EntregaInicial() {
  const [supabase] = useState(
    () => createClient()
  );

  const [cargando, setCargando] =
    useState(false);

  const [password, setPassword] =
    useState("");

  const [error, setError] =
    useState("");

  const [completado, setCompletado] =
    useState(false);

  const [copiado, setCopiado] =
    useState(false);

  async function generar() {
    if (cargando || completado) return;

    const confirmado = window.confirm(
      "¿Confirmás establecer una nueva contraseña para Diego Lucero?"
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
            "Content-Type": "application/json",

            Authorization:
              `Bearer ${session.access_token}`,
          },

          body: JSON.stringify({
            confirmacion: "ENTREGA",
          }),

          cache: "no-store",
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok || !datos.ok) {
        throw new Error(
          datos.error ||
          "No se pudo completar la operación."
        );
      }

      setPassword(datos.password);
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

  async function copiar() {
    try {
      await navigator.clipboard.writeText(
        password
      );

      setCopiado(true);

    } catch {
      setError(
        "No se pudo copiar automáticamente."
      );
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f1f5f9",
        padding: 24,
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
        }}
      >
        <h2>Entrega inicial</h2>

        <p>
          Restablecimiento excepcional
          de credenciales.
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
          <button
            className="btn btn-primary"
            onClick={generar}
            disabled={cargando}
          >
            {cargando
              ? "Procesando..."
              : "Generar nueva contraseña"}
          </button>
        )}

        {error && (
          <p style={{ color: "#b91c1c" }}>
            {error}
          </p>
        )}

        {password && (
          <div
            style={{
              marginTop: 20,
              padding: 16,
              border: "1px solid #cbd5e1",
              borderRadius: 10,
            }}
          >
            <strong>Nueva contraseña</strong>

            <p
              style={{
                fontFamily: "monospace",
                overflowWrap: "anywhere",
                userSelect: "all",
                fontSize: 18,
              }}
            >
              {password}
            </p>

            <button
              className="btn btn-primary"
              onClick={copiar}
            >
              {copiado
                ? "Contraseña copiada"
                : "Copiar contraseña"}
            </button>

            <p>
              Compartila únicamente con
              el destinatario autorizado.
              No cierres esta pantalla
              hasta haberla guardado.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
