"use client";

import {
  useEffect,
  useState,
  useCallback,
} from "react";

import { createClient } from "@/lib/supabase";

type Rol =
  | "dueno"
  | "administrador"
  | "tecnico"
  | "consulta";

type Props = {
  usuarioId: string;
  usuarioNombre: string;
  usuarioRol: Rol;
  usuarioActivo: boolean;
  deshabilitado?: boolean;
};

type Credencial = {
  usuario_id: string;
  cambio_obligatorio: boolean;
  contraseña_provisoria_emitida_en: string | null;
  contraseña_provisoria_vence_en: string | null;
  ultimo_cambio_en: string | null;
  operacion_en_curso: boolean;
};

type Evento = {
  id: string;
  evento: string;
  motivo: string | null;
  fecha_evento: string;
  resultado: string;
};

type PasswordGenerada = {
  password: string;
  vencimiento: string;
};

function formatearFecha(fecha: string | null) {
  if (!fecha) return "Sin registros";

  const valor = new Date(fecha);

  if (Number.isNaN(valor.getTime())) {
    return "Sin registros";
  }

  return valor.toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    dateStyle: "short",
    timeStyle: "short",
  });
}

function nombreEvento(evento: string) {
  const nombres: Record<string, string> = {
    restablecimiento: "Restablecimiento",
    cambio_voluntario: "Cambio voluntario",
    cambio_obligatorio: "Cambio obligatorio",
    vencimiento: "Vencimiento",
    revocacion_sesiones: "Revocación de sesiones",
  };

  return nombres[evento] || evento;
}

export default function SeguridadCredenciales({
  usuarioId,
  usuarioNombre,
  usuarioRol,
  usuarioActivo,
  deshabilitado = false,
}: Props) {
  const [supabase] = useState(() => createClient());

  const [credencial, setCredencial] =
    useState<Credencial | null>(null);

  const [historial, setHistorial] =
    useState<Evento[]>([]);

  const [autorizado, setAutorizado] =
    useState(false);

  const [cargando, setCargando] =
    useState(true);

  const [procesando, setProcesando] =
    useState(false);

  const [mostrarFormulario, setMostrarFormulario] =
    useState(false);

  const [mostrarHistorial, setMostrarHistorial] =
    useState(false);

  const [motivo, setMotivo] =
    useState("");

  const [error, setError] =
    useState("");

  const [mensaje, setMensaje] =
    useState("");

  const [copiada, setCopiada] =
    useState(false);

  const [passwordGenerada, setPasswordGenerada] =
    useState<PasswordGenerada | null>(null);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setAutorizado(false);
    setError("");

    try {
      const {
        data: autenticacion,
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !autenticacion.user) {
        throw new Error(
          "No se pudo verificar la sesión."
        );
      }

      const {
        data: actor,
        error: actorError,
      } = await supabase
        .from("profiles")
        .select("id, role, activo")
        .eq("id", autenticacion.user.id)
        .single();

      if (actorError || !actor) {
        throw new Error(
          "No se pudieron verificar los permisos."
        );
      }

      const permiso =
        actor.activo === true &&
        actor.id !== usuarioId &&
        usuarioRol !== "dueno" &&
        (
          actor.role === "dueno" ||
          (
            actor.role === "administrador" &&
            ["tecnico", "consulta"].includes(
              usuarioRol
            )
          )
        );

      if (!permiso) {
        setAutorizado(false);
        return;
      }

      setAutorizado(true);

      const {
        data: seguridad,
        error: seguridadError,
      } = await supabase
        .from("seguridad_credenciales")
        .select(`
          usuario_id,
          cambio_obligatorio,
          contraseña_provisoria_emitida_en,
          contraseña_provisoria_vence_en,
          ultimo_cambio_en,
          operacion_en_curso
        `)
        .eq("usuario_id", usuarioId)
        .maybeSingle();

      if (seguridadError) {
        throw new Error(
          "No se pudo consultar el estado de las credenciales."
        );
      }

      setCredencial(seguridad as Credencial | null);

      const {
        data: eventos,
        error: historialError,
      } = await supabase
        .from("historial_credenciales")
        .select(`
          id,
          evento,
          motivo,
          fecha_evento,
          resultado
        `)
        .eq("usuario_id", usuarioId)
        .order("fecha_evento", {
          ascending: false,
        })
        .limit(20);

      if (historialError) {
        throw new Error(
          "No se pudo consultar el historial de seguridad."
        );
      }

      setHistorial((eventos || []) as Evento[]);

    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "No se pudo cargar la información."
      );
    } finally {
      setCargando(false);
    }
  }, [
    supabase,
    usuarioId,
    usuarioRol,
  ]);

  useEffect(() => {
    setPasswordGenerada(null);
    setMostrarFormulario(false);
    setMostrarHistorial(false);
    setMotivo("");
    setMensaje("");
    setCopiada(false);

    void cargarDatos();
  }, [cargarDatos]);

  const vencimiento =
    credencial?.contraseña_provisoria_vence_en;

  const fechaVencimiento = vencimiento
    ? new Date(vencimiento).getTime()
    : NaN;

  const vencida =
    credencial?.cambio_obligatorio === true &&
    (
      !Number.isFinite(fechaVencimiento) ||
      fechaVencimiento <= Date.now()
    );

  const operacionBloqueada =
    credencial?.operacion_en_curso === true;

  let estado = "Habilitadas";
  let colorEstado = "#15803d";
  let fondoEstado = "#dcfce7";

  if (!credencial) {
    estado = "Sin registro de seguridad";
    colorEstado = "#475569";
    fondoEstado = "#f1f5f9";
  }

  if (credencial?.cambio_obligatorio) {
    estado = "Cambio obligatorio pendiente";
    colorEstado = "#92400e";
    fondoEstado = "#fef3c7";
  }

  if (vencida) {
    estado = "Contraseña provisoria vencida";
    colorEstado = "#b91c1c";
    fondoEstado = "#fee2e2";
  }

  if (operacionBloqueada) {
    estado = "Operación de seguridad bloqueada";
    colorEstado = "#b91c1c";
    fondoEstado = "#fee2e2";
  }

  if (!usuarioActivo) {
    estado = "Usuario inactivo";
    colorEstado = "#475569";
    fondoEstado = "#f1f5f9";
  }

  async function generarPassword() {
    if (
      !autorizado ||
      !usuarioActivo ||
      deshabilitado ||
      procesando ||
      operacionBloqueada ||
      cargando ||
      passwordGenerada
    ) {
      return;
    }

    const motivoNormalizado = motivo.trim();

    if (
      motivoNormalizado.length < 5 ||
      motivoNormalizado.length > 500
    ) {
      setError(
        "Ingresá un motivo de entre 5 y 500 caracteres."
      );
      return;
    }

    const confirmar = window.confirm(
      `¿Confirmás el restablecimiento de contraseña de ${usuarioNombre}? Su contraseña anterior dejará de funcionar si el restablecimiento se completa.`
    );

    if (!confirmar) return;

    setProcesando(true);
    setError("");
    setMensaje("");
    setCopiada(false);

    try {
      const {
        data: sesion,
        error: sesionError,
      } = await supabase.auth.getSession();

      if (sesionError || !sesion.session) {
        throw new Error(
          "La sesión no está disponible."
        );
      }

      const respuesta = await fetch(
        "/api/usuarios/restablecer-password",
        {
          method: "POST",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            Authorization:
              `Bearer ${sesion.session.access_token}`,
          },
          body: JSON.stringify({
            usuario_id: usuarioId,
            motivo: motivoNormalizado,
          }),
        }
      );

      const resultado = await respuesta
        .json()
        .catch(() => null);

      if (
        !respuesta.ok ||
        resultado?.ok !== true ||
        typeof resultado.password_provisoria !== "string" ||
        typeof resultado.vence_en !== "string"
      ) {
        throw new Error(
          resultado?.error ||
          "No se pudo generar la contraseña provisoria."
        );
      }

      setPasswordGenerada({
        password: resultado.password_provisoria,
        vencimiento: resultado.vence_en,
      });

      setMostrarFormulario(false);
      setMotivo("");

      setMensaje(
        "Contraseña provisoria generada correctamente."
      );

      await cargarDatos();

    } catch (e) {
      const detalle =
        e instanceof Error
          ? e.message
          : "No se pudo completar la operación.";

      await cargarDatos();
      setError(detalle);

    } finally {
      setProcesando(false);
    }
  }

  async function copiarPassword() {
    if (!passwordGenerada) return;

    try {
      await navigator.clipboard.writeText(
        passwordGenerada.password
      );

      setCopiada(true);

    } catch {
      setError(
        "No se pudo copiar automáticamente. Seleccioná y copiá la contraseña manualmente."
      );
    }
  }

  function cerrarPassword() {
    const confirmar = window.confirm(
      "La contraseña dejará de mostrarse y no podrá recuperarse. ¿Confirmás que ya la guardaste o entregaste de forma segura?"
    );

    if (!confirmar) return;

    setPasswordGenerada(null);
    setCopiada(false);
    setMensaje("");
  }

  if (cargando && !autorizado) {
    return (
      <section className="card">
        <p>
          Consultando seguridad de credenciales...
        </p>
      </section>
    );
  }

  if (!autorizado) {
    return null;
  }

  const puedeGenerar =
    usuarioActivo &&
    !deshabilitado &&
    !operacionBloqueada &&
    !procesando &&
    !cargando &&
    !passwordGenerada &&
    !error;

  return (
    <section
      className="card"
      style={{
        marginTop: 20,
        padding: 20,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h2
            style={{
              fontSize: 19,
              margin: "0 0 5px",
            }}
          >
            Seguridad y credenciales
          </h2>

          <p
            style={{
              color: "#64748b",
              fontSize: 13,
              margin: 0,
            }}
          >
            Administración segura del acceso del usuario.
          </p>
        </div>

        <span
          style={{
            padding: "6px 10px",
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 600,
            color: colorEstado,
            background: fondoEstado,
          }}
        >
          {estado}
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 12,
          marginTop: 20,
        }}
      >
        {[
          {
            titulo: "Cambio obligatorio",
            valor: credencial
              ? credencial.cambio_obligatorio
                ? "Sí"
                : "No"
              : "Sin registro",
          },
          {
            titulo: "Último restablecimiento",
            valor: formatearFecha(
              credencial
                ?.contraseña_provisoria_emitida_en
                ?? historial.find(
                  (e) =>
                    e.evento === "restablecimiento" &&
                    e.resultado === "exitoso"
                )?.fecha_evento
                ?? null
            ),
          },
          {
            titulo: "Vencimiento de clave provisoria",
            valor: formatearFecha(
              credencial
                ?.contraseña_provisoria_vence_en
                ?? null
            ),
          },
          {
            titulo: "Último cambio de contraseña",
            valor: formatearFecha(
              credencial?.ultimo_cambio_en
                ?? null
            ),
          },
        ].map((item) => (
          <div
            key={item.titulo}
            style={{
              padding: 12,
              border: "1px solid #e2e8f0",
              borderRadius: 8,
            }}
          >
            <div
              style={{
                color: "#64748b",
                fontSize: 12,
                marginBottom: 5,
              }}
            >
              {item.titulo}
            </div>

            <strong style={{ fontSize: 14 }}>
              {item.valor}
            </strong>
          </div>
        ))}
      </div>

      {deshabilitado && (
        <p style={{ color: "#92400e", fontSize: 13 }}>
          Guardá los cambios del perfil antes de
          realizar operaciones de seguridad.
        </p>
      )}

      {operacionBloqueada && (
        <div
          style={{
            background: "#fee2e2",
            color: "#991b1b",
            padding: 12,
            borderRadius: 8,
            marginTop: 15,
            fontSize: 13,
          }}
        >
          Existe una operación de seguridad en curso
          o interrumpida. Se requiere revisión
          administrativa antes de continuar.
        </div>
      )}

      {error && (
        <div
          role="alert"
          style={{
            background: "#fee2e2",
            color: "#991b1b",
            padding: 12,
            borderRadius: 8,
            marginTop: 15,
            fontSize: 13,
          }}
        >
          {error}

          {!passwordGenerada && (
            <button
              type="button"
              disabled={procesando || cargando}
              onClick={() => void cargarDatos()}
              style={{
                display: "block",
                marginTop: 8,
                cursor: "pointer",
              }}
            >
              Actualizar estado
            </button>
          )}
        </div>
      )}

      {mensaje && (
        <div
          role="status"
          style={{
            background: "#dcfce7",
            color: "#166534",
            padding: 12,
            borderRadius: 8,
            marginTop: 15,
            fontSize: 13,
          }}
        >
          {mensaje}
        </div>
      )}

      {!passwordGenerada && (
        <div
          style={{
            borderTop: "1px solid #e2e8f0",
            marginTop: 20,
            paddingTop: 16,
          }}
        >
          <h3
            style={{
              fontSize: 15,
              margin: "0 0 8px",
            }}
          >
            Restablecimiento de contraseña
          </h3>

          <p
            style={{
              color: "#64748b",
              fontSize: 13,
            }}
          >
            Generá una contraseña provisoria con
            vigencia de 24 horas. El usuario deberá
            modificarla antes de acceder a los
            módulos operativos.
          </p>

          {!mostrarFormulario ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!puedeGenerar}
              onClick={() => {
                setError("");
                setMostrarFormulario(true);
              }}
            >
              Generar contraseña provisoria
            </button>
          ) : (
            <div
              style={{
                border: "1px solid #e2e8f0",
                borderRadius: 8,
                padding: 15,
                marginTop: 12,
              }}
            >
              <label
                htmlFor={`motivo-${usuarioId}`}
                style={{
                  display: "block",
                  fontWeight: 600,
                  fontSize: 13,
                  marginBottom: 8,
                }}
              >
                Motivo del restablecimiento
              </label>

              <textarea
                id={`motivo-${usuarioId}`}
                value={motivo}
                maxLength={500}
                rows={3}
                disabled={procesando}
                placeholder="Ej.: El usuario informa que olvidó su contraseña."
                onChange={(e) =>
                  setMotivo(e.target.value)
                }
                style={{
                  width: "100%",
                  padding: 10,
                  border: "1px solid #cbd5e1",
                  borderRadius: 8,
                  resize: "vertical",
                  boxSizing: "border-box",
                }}
              />

              <p
                style={{
                  fontSize: 11,
                  color: "#64748b",
                  textAlign: "right",
                  margin: "4px 0 12px",
                }}
              >
                {motivo.length}/500
              </p>

              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={
                    !puedeGenerar ||
                    motivo.trim().length < 5
                  }
                  onClick={() =>
                    void generarPassword()
                  }
                >
                  {procesando
                    ? "Procesando..."
                    : "Confirmar restablecimiento"}
                </button>

                <button
                  type="button"
                  className="btn"
                  disabled={procesando}
                  onClick={() => {
                    setMostrarFormulario(false);
                    setMotivo("");
                    setError("");
                  }}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {passwordGenerada && (
        <div
          style={{
            marginTop: 20,
            border: "1px solid #f59e0b",
            borderRadius: 10,
            padding: 16,
          }}
        >
          <h3
            style={{
              margin: "0 0 10px",
              fontSize: 16,
            }}
          >
            Contraseña provisoria
          </h3>

          <p
            style={{
              color: "#92400e",
              fontSize: 13,
            }}
          >
            Esta contraseña se muestra únicamente
            durante esta operación. Entregala al
            usuario mediante un canal seguro.
          </p>

          <input
            type="text"
            readOnly
            autoComplete="off"
            spellCheck={false}
            value={passwordGenerada.password}
            aria-label="Contraseña provisoria generada"
            onFocus={(e) => e.target.select()}
            style={{
              width: "100%",
              padding: 14,
              fontFamily: "monospace",
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: 1,
              textAlign: "center",
              border: "1px solid #cbd5e1",
              borderRadius: 8,
              boxSizing: "border-box",
            }}
          />

          <p style={{ fontSize: 13 }}>
            <strong>Vence: </strong>
            {formatearFecha(
              passwordGenerada.vencimiento
            )}
          </p>

          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                void copiarPassword()
              }
            >
              {copiada
                ? "Contraseña copiada"
                : "Copiar contraseña"}
            </button>

            <button
              type="button"
              className="btn"
              onClick={cerrarPassword}
            >
              Finalizar y ocultar
            </button>
          </div>
        </div>
      )}

      <div
        style={{
          marginTop: 20,
          borderTop: "1px solid #e2e8f0",
          paddingTop: 14,
        }}
      >
        <button
          type="button"
          aria-expanded={mostrarHistorial}
          onClick={() =>
            setMostrarHistorial(
              !mostrarHistorial
            )
          }
          style={{
            width: "100%",
            background: "transparent",
            border: 0,
            cursor: "pointer",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "5px 0",
            fontWeight: 600,
            fontSize: 14,
            color: "inherit",
          }}
        >
          <span>
            Historial de seguridad ({historial.length})
          </span>

          <span>
            {mostrarHistorial ? "−" : "+"}
          </span>
        </button>

        {mostrarHistorial && (
          <div style={{ marginTop: 12 }}>
            {historial.length === 0 ? (
              <p
                style={{
                  color: "#64748b",
                  fontSize: 13,
                }}
              >
                No hay eventos registrados.
              </p>
            ) : (
              historial.map((evento) => (
                <div
                  key={evento.id}
                  style={{
                    padding: "12px 0",
                    borderBottom:
                      "1px solid #e2e8f0",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent:
                        "space-between",
                      gap: 10,
                      flexWrap: "wrap",
                    }}
                  >
                    <strong
                      style={{ fontSize: 13 }}
                    >
                      {nombreEvento(evento.evento)}
                    </strong>

                    <span
                      style={{
                        fontSize: 12,
                        color:
                          evento.resultado ===
                          "exitoso"
                            ? "#15803d"
                            : "#b91c1c",
                      }}
                    >
                      {evento.resultado === "exitoso"
                        ? "Exitoso"
                        : "Fallido"}
                    </span>
                  </div>

                  <div
                    style={{
                      fontSize: 12,
                      color: "#64748b",
                      marginTop: 4,
                    }}
                  >
                    {formatearFecha(
                      evento.fecha_evento
                    )}
                  </div>

                  {evento.motivo && (
                    <p
                      style={{
                        fontSize: 13,
                        margin: "6px 0 0",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {evento.motivo}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}
