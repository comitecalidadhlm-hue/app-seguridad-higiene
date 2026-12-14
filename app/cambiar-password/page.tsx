"use client";

import {
  FormEvent,
  useEffect,
  useState,
} from "react";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

type Credencial = {
  cambio_obligatorio: boolean;
  contraseña_provisoria_vence_en: string | null;
  operacion_en_curso: boolean;
};

export default function CambiarPasswordPage() {
  const router = useRouter();

  const [supabase] = useState(() => createClient());

  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [habilitado, setHabilitado] = useState(false);

  const [obligatorio, setObligatorio] = useState(false);
  const [vencimiento, setVencimiento] = useState("");
  const [email, setEmail] = useState("");

  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [confirmacion, setConfirmacion] = useState("");

  const [mostrar, setMostrar] = useState(false);
  const [error, setError] = useState("");
  const [completado, setCompletado] = useState(false);

  useEffect(() => {
    let vigente = true;

    async function verificarAcceso() {
      try {
        const {
          data: autenticacion,
          error: authError,
        } = await supabase.auth.getUser();

        if (!vigente) return;

        if (authError || !autenticacion.user) {
          router.replace("/login");
          return;
        }

        setEmail(autenticacion.user.email || "");

        const {
          data,
          error: credencialError,
        } = await supabase
          .from("seguridad_credenciales")
          .select(`
            cambio_obligatorio,
            contraseña_provisoria_vence_en,
            operacion_en_curso
          `)
          .eq("usuario_id", autenticacion.user.id)
          .maybeSingle();

        if (!vigente) return;

        if (credencialError) {
          throw new Error(
            "No se pudo verificar el estado de tus credenciales."
          );
        }

        const credencial = data as Credencial | null;

        if (credencial?.operacion_en_curso) {
          throw new Error(
            "Existe una operación de seguridad pendiente. Contactá al administrador."
          );
        }

        const requiereCambio =
          credencial?.cambio_obligatorio === true;

        setObligatorio(requiereCambio);

        if (requiereCambio) {
          const fecha =
            credencial?.contraseña_provisoria_vence_en;

          const tiempo = fecha
            ? new Date(fecha).getTime()
            : NaN;

          if (
            !Number.isFinite(tiempo) ||
            tiempo <= Date.now()
          ) {
            throw new Error(
              "Tu contraseña provisoria venció. Solicitá una nueva al administrador."
            );
          }

          setVencimiento(
            new Date(tiempo).toLocaleString("es-AR", {
              timeZone:
                "America/Argentina/Buenos_Aires",
              dateStyle: "short",
              timeStyle: "short",
            })
          );
        } else {
          const {
            data: acceso,
            error: accesoError,
          } = await supabase.rpc(
            "credenciales_habilitadas"
          );

          if (!vigente) return;

          if (accesoError || acceso !== true) {
            throw new Error(
              "Tu sesión no está habilitada. Volvé a iniciar sesión."
            );
          }
        }

        setHabilitado(true);

      } catch (e) {
        if (vigente) {
          setError(
            e instanceof Error
              ? e.message
              : "No se pudo verificar el acceso."
          );
        }
      } finally {
        if (vigente) {
          setCargando(false);
        }
      }
    }

    void verificarAcceso();

    return () => {
      vigente = false;
    };
  }, [supabase, router]);

  const requisitos = [
    {
      texto: "Entre 12 y 64 caracteres",
      valido:
        nueva.length >= 12 &&
        nueva.length <= 64,
    },
    {
      texto: "Una letra mayúscula",
      valido: /[A-Z]/.test(nueva),
    },
    {
      texto: "Una letra minúscula",
      valido: /[a-z]/.test(nueva),
    },
    {
      texto: "Un número",
      valido: /[0-9]/.test(nueva),
    },
    {
      texto: "Un carácter especial",
      valido: /[^A-Za-z0-9\s]/.test(nueva),
    },
    {
      texto: "Diferente de la contraseña actual",
      valido:
        actual.length > 0 &&
        nueva.length > 0 &&
        nueva !== actual,
    },
    {
      texto: "Las contraseñas coinciden",
      valido:
        nueva.length > 0 &&
        nueva === confirmacion,
    },
  ];

  const passwordValida = requisitos.every(
    (item) => item.valido
  );

  async function volverLogin() {
    setActual("");
    setNueva("");
    setConfirmacion("");

    try {
      await supabase.auth.signOut({
        scope: "local",
      });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  async function guardarPassword(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      procesando ||
      !habilitado ||
      !passwordValida ||
      !actual
    ) {
      return;
    }

    setProcesando(true);
    setError("");

    try {
      const {
        data: sesion,
        error: sesionError,
      } = await supabase.auth.getSession();

      if (sesionError || !sesion.session) {
        throw new Error(
          "La sesión expiró. Volvé a iniciar sesión."
        );
      }

      const respuesta = await fetch(
        "/api/usuarios/cambiar-password",
        {
          method: "POST",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            Authorization:
              `Bearer ${sesion.session.access_token}`,
          },
          body: JSON.stringify({
            password_actual: actual,
            password_nueva: nueva,
            confirmacion,
          }),
        }
      );

      const resultado = await respuesta
        .json()
        .catch(() => null);

      if (
        !respuesta.ok ||
        resultado?.ok !== true
      ) {
        throw new Error(
          resultado?.error ||
          "No se pudo actualizar la contraseña."
        );
      }

      setActual("");
      setNueva("");
      setConfirmacion("");
      setHabilitado(false);
      setCompletado(true);

      await supabase.auth.signOut({
        scope: "local",
      }).catch(() => undefined);

    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "No se pudo completar la operación."
      );
    } finally {
      setProcesando(false);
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
          maxWidth: 460,
          padding: 28,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            textAlign: "center",
            marginBottom: 24,
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: 60,
              height: 60,
              margin: "0 auto 15px",
              borderRadius: 16,
              background: "#e2e8f0",
              display: "grid",
              placeItems: "center",
              fontSize: 28,
            }}
          >
            {completado ? "✓" : "🔒"}
          </div>

          <h1
            style={{
              fontSize: 23,
              margin: "0 0 8px",
            }}
          >
            {completado
              ? "Contraseña actualizada"
              : obligatorio
                ? "Cambio obligatorio de contraseña"
                : "Cambiar contraseña"}
          </h1>

          <p style={textoSecundario}>
            Seguridad e Higiene
          </p>

          {email && !completado && (
            <p
              style={{
                ...textoSecundario,
                marginTop: 8,
                overflowWrap: "anywhere",
              }}
            >
              {email}
            </p>
          )}
        </div>

        {cargando && (
          <p
            role="status"
            style={{ textAlign: "center" }}
          >
            Verificando credenciales...
          </p>
        )}

        {error && (
          <div
            role="alert"
            style={{
              padding: 12,
              borderRadius: 8,
              background: "#fee2e2",
              color: "#991b1b",
              fontSize: 13,
              marginBottom: 16,
            }}
          >
            {error}
          </div>
        )}

        {completado && (
          <>
            <div
              role="status"
              style={{
                background: "#dcfce7",
                color: "#166534",
                padding: 16,
                borderRadius: 8,
                fontSize: 14,
                lineHeight: 1.6,
                marginBottom: 20,
              }}
            >
              Tu contraseña fue actualizada
              correctamente. Para continuar, iniciá
              sesión nuevamente con tu nueva
              contraseña.
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: "100%" }}
              onClick={() => void volverLogin()}
            >
              Ir al inicio de sesión
            </button>
          </>
        )}

        {!cargando &&
          !completado &&
          habilitado && (
            <>
              {obligatorio && (
                <div
                  style={{
                    background: "#fffbeb",
                    color: "#92400e",
                    border: "1px solid #fde68a",
                    padding: 14,
                    borderRadius: 8,
                    fontSize: 13,
                    lineHeight: 1.6,
                    marginBottom: 20,
                  }}
                >
                  Por seguridad, debés reemplazar
                  tu contraseña provisoria antes
                  de acceder a la aplicación.

                  {vencimiento && (
                    <p
                      style={{
                        margin: "8px 0 0",
                        fontWeight: 600,
                      }}
                    >
                      Vencimiento: {vencimiento}
                    </p>
                  )}
                </div>
              )}

              <form onSubmit={guardarPassword}>
                <div style={campoStyle}>
                  <label htmlFor="password-actual">
                    {obligatorio
                      ? "Contraseña provisoria"
                      : "Contraseña actual"}
                  </label>

                  <input
                    id="password-actual"
                    className="input"
                    type={mostrar ? "text" : "password"}
                    autoComplete="current-password"
                    value={actual}
                    maxLength={128}
                    disabled={procesando}
                    onChange={(e) =>
                      setActual(e.target.value)
                    }
                    required
                    style={inputStyle}
                  />
                </div>

                <div style={campoStyle}>
                  <label htmlFor="password-nueva">
                    Nueva contraseña
                  </label>

                  <input
                    id="password-nueva"
                    className="input"
                    type={mostrar ? "text" : "password"}
                    autoComplete="new-password"
                    value={nueva}
                    maxLength={64}
                    disabled={procesando}
                    onChange={(e) =>
                      setNueva(e.target.value)
                    }
                    required
                    style={inputStyle}
                  />
                </div>

                <div style={campoStyle}>
                  <label htmlFor="password-confirmacion">
                    Confirmar nueva contraseña
                  </label>

                  <input
                    id="password-confirmacion"
                    className="input"
                    type={mostrar ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmacion}
                    maxLength={64}
                    disabled={procesando}
                    onChange={(e) =>
                      setConfirmacion(e.target.value)
                    }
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
                    marginBottom: 18,
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={mostrar}
                    onChange={(e) =>
                      setMostrar(e.target.checked)
                    }
                  />
                  Mostrar contraseñas
                </label>

                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: 8,
                    padding: 14,
                    marginBottom: 20,
                  }}
                >
                  <strong
                    style={{
                      fontSize: 13,
                      display: "block",
                      marginBottom: 10,
                    }}
                  >
                    Requisitos de seguridad
                  </strong>

                  {requisitos.map((item) => (
                    <div
                      key={item.texto}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 6,
                        fontSize: 12,
                        color: item.valido
                          ? "#15803d"
                          : "#64748b",
                      }}
                    >
                      <span aria-hidden="true">
                        {item.valido ? "✓" : "○"}
                      </span>

                      {item.texto}
                    </div>
                  ))}
                </div>

                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={
                    procesando ||
                    !passwordValida ||
                    !actual
                  }
                  style={{
                    width: "100%",
                    padding: 12,
                  }}
                >
                  {procesando
                    ? "Actualizando contraseña..."
                    : "Actualizar contraseña"}
                </button>
              </form>
            </>
          )}

        {!cargando && !completado && (
          <button
            type="button"
            className="btn"
            disabled={procesando}
            onClick={() => void volverLogin()}
            style={{
              width: "100%",
              marginTop: 12,
            }}
          >
            Cerrar sesión
          </button>
        )}

        <p
          style={{
            ...textoSecundario,
            textAlign: "center",
            fontSize: 11,
            marginTop: 24,
          }}
        >
          Sistema de gestión integral de
          Seguridad e Higiene
        </p>
      </section>
    </main>
  );
}

const textoSecundario = {
  color: "#64748b",
  fontSize: 13,
  lineHeight: 1.6,
  margin: 0,
};

const campoStyle = {
  display: "flex",
  flexDirection: "column" as const,
  gap: 7,
  marginBottom: 16,
  fontSize: 13,
  fontWeight: 600,
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box" as const,
  padding: 11,
};
