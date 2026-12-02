
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase";

type Alerta = {
  id: number;
  categoria: string;
  nombre: string;
  descripcion: string;
  dias_preventiva: number;
  dias_prioritaria: number;
  habilitada: boolean;
  mostrar_dashboard: boolean;
  actualizado_en: string;
};

const valoresOriginales: Record<
  string,
  [number, number]
> = {
  documentacion: [30, 7],
  inspecciones: [7, 2],
  actividades: [3, 1],
  capacitaciones: [15, 3],
  mediciones_ambientales: [30, 7],
  acciones_correctivas: [7, 2],
  renovaciones_contractuales: [30, 7],
};

export default function AlertasVencimientos() {
  const [alertas, setAlertas] =
    useState<Alerta[]>([]);

  const [cargando, setCargando] =
    useState(true);

  const [guardando, setGuardando] =
    useState(false);

  const [cargado, setCargado] =
    useState(false);

  const [mensaje, setMensaje] =
    useState("");

  const [error, setError] =
    useState("");

  const [actualizado, setActualizado] =
    useState("");

  async function cargar() {
    setCargando(true);
    setCargado(false);
    setError("");
    setMensaje("");

    try {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("configuracion_alertas")
        .select("*")
        .order("id", { ascending: true });

      if (error) throw error;

      if (!data || data.length === 0) {
        throw new Error(
          "No se encontraron categorías de alertas."
        );
      }

      setAlertas(data);

      const fechas = data
        .map((item) => item.actualizado_en)
        .filter(Boolean)
        .sort();

      setActualizado(
        fechas[fechas.length - 1] || ""
      );

      setCargado(true);

    } catch (e) {
      console.error(e);

      setError(
        "No se pudo cargar la configuración de alertas."
      );

    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    void cargar();
  }, []);

  function actualizar(
    id: number,
    cambios: Partial<Alerta>
  ) {
    setAlertas((anteriores) =>
      anteriores.map((item) =>
        item.id === id
          ? { ...item, ...cambios }
          : item
      )
    );

    setMensaje("");
    setError("");
  }

  function restablecer() {
    setAlertas((anteriores) =>
      anteriores.map((item) => {
        const original =
          valoresOriginales[item.categoria];

        if (!original) return item;

        return {
          ...item,
          dias_preventiva: original[0],
          dias_prioritaria: original[1],
          habilitada: true,
          mostrar_dashboard: true,
        };
      })
    );

    setError("");

    setMensaje(
      "Valores originales seleccionados. Guardá los cambios para confirmarlos."
    );
  }

  async function guardar(
    evento: FormEvent<HTMLFormElement>
  ) {
    evento.preventDefault();

    if (guardando || !cargado) return;

    setError("");
    setMensaje("");

    for (const alerta of alertas) {
      const preventiva =
        alerta.dias_preventiva;

      const prioritaria =
        alerta.dias_prioritaria;

      if (
        !Number.isInteger(preventiva) ||
        !Number.isInteger(prioritaria) ||
        preventiva < 1 ||
        preventiva > 365 ||
        prioritaria < 0 ||
        prioritaria >= preventiva
      ) {
        setError(
          `Revisá los plazos de ${alerta.nombre}. La alerta prioritaria debe ser inferior a la preventiva.`
        );

        return;
      }
    }

    setGuardando(true);

    let guardadas = 0;

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error(
          "La sesión no es válida."
        );
      }

      const {
        data: perfil,
        error: perfilError,
      } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (
        perfilError ||
        perfil?.role !== "dueno"
      ) {
        throw new Error(
          "No tenés permisos para modificar las alertas."
        );
      }

      const resultados: Alerta[] = [];

      for (const alerta of alertas) {
        const { data, error } =
          await supabase
            .from("configuracion_alertas")
            .update({
              dias_preventiva:
                alerta.dias_preventiva,

              dias_prioritaria:
                alerta.dias_prioritaria,

              habilitada:
                alerta.habilitada,

              mostrar_dashboard:
                alerta.mostrar_dashboard,
            })
            .eq("id", alerta.id)
            .select("*")
            .single();

        if (error || !data) {
          throw error ||
            new Error(
              "No se pudo actualizar la categoría."
            );
        }

        resultados.push(data);
        guardadas++;
      }

      setAlertas(resultados);

      const fechas = resultados
        .map((item) => item.actualizado_en)
        .sort();

      setActualizado(
        fechas[fechas.length - 1] || ""
      );

      setMensaje(
        "La configuración de alertas se guardó correctamente."
      );

      window.dispatchEvent(
        new Event("alertas-actualizadas")
      );

    } catch (e) {
      console.error(e);

      if (guardadas > 0) {
        setError(
          `Se guardaron ${guardadas} categorías antes de producirse un error. Reintentá el guardado o recargá la configuración.`
        );
      } else {
        setError(
          e instanceof Error
            ? e.message
            : "No se pudieron guardar las alertas."
        );
      }

    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <section className="card">
        Cargando configuración de alertas...
      </section>
    );
  }

  if (!cargado) {
    return (
      <section className="card">
        <p role="alert">{error}</p>

        <button
          type="button"
          className="btn"
          onClick={cargar}
        >
          Reintentar carga
        </button>
      </section>
    );
  }

  const activas = alertas.filter(
    (item) => item.habilitada
  ).length;

  const visibles = alertas.filter(
    (item) =>
      item.habilitada &&
      item.mostrar_dashboard
  ).length;

  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>
        Alertas y vencimientos
      </h2>

      <p style={{
        color: "var(--text-soft)",
      }}>
        Administrá los plazos de anticipación
        y la visualización de las alertas
        de la consultora.
      </p>

      {/* RESUMEN */}

      <div
        className="grid"
        style={{ marginBottom: 24 }}
      >
        {[
          {
            nombre: "Categorías",
            valor: alertas.length,
          },
          {
            nombre: "Alertas habilitadas",
            valor: activas,
          },
          {
            nombre: "Visibles en dashboard",
            valor: visibles,
          },
        ].map((item) => (
          <div
            key={item.nombre}
            style={{
              padding: 16,
              borderRadius: 12,
              background:
                "var(--primary-soft)",
              border:
                "1px solid var(--border)",
            }}
          >
            <div style={{
              fontSize: 13,
              color: "var(--text-soft)",
            }}>
              {item.nombre}
            </div>

            <strong style={{
              display: "block",
              fontSize: 28,
              marginTop: 6,
            }}>
              {item.valor}
            </strong>
          </div>
        ))}
      </div>

      {/* CLASIFICACIÓN */}

      <div style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 16,
        padding: 14,
        border:
          "1px solid var(--border)",
        borderRadius: 10,
        marginBottom: 24,
        fontSize: 13,
      }}>
        {[
          {
            nombre: "Preventiva",
            color: "#2563eb",
          },
          {
            nombre: "Prioritaria",
            color: "#d97706",
          },
          {
            nombre: "Vencida",
            color: "#dc2626",
          },
          {
            nombre: "Resuelta",
            color: "#15803d",
          },
        ].map((item) => (
          <span
            key={item.nombre}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
            }}
          >
            <span style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: item.color,
            }} />

            {item.nombre}
          </span>
        ))}
      </div>

      <form onSubmit={guardar}>
        <fieldset
          disabled={guardando}
          style={{
            border: 0,
            padding: 0,
            margin: 0,
            minWidth: 0,
          }}
        >

          {/* TABLA DE CONFIGURACIÓN */}

          <div style={{
            overflowX: "auto",
            border:
              "1px solid var(--border)",
            borderRadius: 12,
          }}>
            <table style={{
              borderCollapse: "collapse",
              minWidth: 720,
            }}>
              <thead>
                <tr style={{
                  background:
                    "var(--surface-soft)",
                }}>
                  {[
                    "Categoría",
                    "Preventiva",
                    "Prioritaria",
                    "Habilitada",
                    "Dashboard",
                  ].map((titulo) => (
                    <th
                      key={titulo}
                      style={{
                        padding: 14,
                        textAlign: "left",
                      }}
                    >
                      {titulo}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {alertas.map((alerta) => (
                  <tr
                    key={alerta.id}
                    style={{
                      borderTop:
                        "1px solid var(--border)",
                      opacity:
                        alerta.habilitada
                          ? 1
                          : 0.65,
                    }}
                  >
                    <td style={{
                      padding: 14,
                      minWidth: 220,
                    }}>
                      <strong>
                        {alerta.nombre}
                      </strong>

                      <div style={{
                        color:
                          "var(--text-soft)",
                        fontSize: 12,
                        marginTop: 5,
                        lineHeight: 1.5,
                      }}>
                        {alerta.descripcion}
                      </div>
                    </td>

                    <td style={{
                      padding: 12,
                      width: 130,
                    }}>
                      <input
                        type="number"
                        className="input"
                        aria-label={
                          `Plazo preventivo de ${alerta.nombre}`
                        }
                        min={1}
                        max={365}
                        step={1}
                        required
                        value={
                          alerta.dias_preventiva
                        }
                        onChange={(e) =>
                          actualizar(
                            alerta.id,
                            {
                              dias_preventiva:
                                Number(
                                  e.target.value
                                ),
                            }
                          )
                        }
                        style={{
                          margin: 0,
                          minWidth: 75,
                        }}
                      />

                      <small>días</small>
                    </td>

                    <td style={{
                      padding: 12,
                      width: 130,
                    }}>
                      <input
                        type="number"
                        className="input"
                        aria-label={
                          `Plazo prioritario de ${alerta.nombre}`
                        }
                        min={0}
                        max={Math.max(
                          0,
                          alerta.dias_preventiva - 1
                        )}
                        step={1}
                        required
                        value={
                          alerta.dias_prioritaria
                        }
                        onChange={(e) =>
                          actualizar(
                            alerta.id,
                            {
                              dias_prioritaria:
                                Number(
                                  e.target.value
                                ),
                            }
                          )
                        }
                        style={{
                          margin: 0,
                          minWidth: 75,
                        }}
                      />

                      <small>días</small>
                    </td>

                    <td style={{
                      padding: 12,
                      textAlign: "center",
                    }}>
                      <input
                        type="checkbox"
                        aria-label={
                          `Habilitar ${alerta.nombre}`
                        }
                        checked={
                          alerta.habilitada
                        }
                        onChange={(e) =>
                          actualizar(
                            alerta.id,
                            {
                              habilitada:
                                e.target.checked,
                            }
                          )
                        }
                        style={{
                          width: 19,
                          height: 19,
                          accentColor:
                            "var(--primary)",
                          cursor: "pointer",
                        }}
                      />
                    </td>

                    <td style={{
                      padding: 12,
                      textAlign: "center",
                    }}>
                      <input
                        type="checkbox"
                        aria-label={
                          `Mostrar ${alerta.nombre} en dashboard`
                        }
                        checked={
                          alerta.mostrar_dashboard
                        }
                        disabled={
                          !alerta.habilitada
                        }
                        onChange={(e) =>
                          actualizar(
                            alerta.id,
                            {
                              mostrar_dashboard:
                                e.target.checked,
                            }
                          )
                        }
                        style={{
                          width: 19,
                          height: 19,
                          accentColor:
                            "var(--primary)",
                          cursor: "pointer",
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ACLARACIÓN */}

          <div style={{
            marginTop: 20,
            marginBottom: 20,
            padding: 16,
            borderRadius: 10,
            background:
              "var(--primary-soft)",
            fontSize: 13,
            lineHeight: 1.6,
          }}>
            <strong>
              Criterios de funcionamiento
            </strong>

            <p style={{ marginBottom: 0 }}>
              Los plazos configurados son
              anticipaciones operativas en días
              corridos. No modifican las fechas
              de vencimiento legales,
              contractuales ni documentales.
              Deshabilitar una alerta no elimina
              la obligación correspondiente.
            </p>
          </div>

          {/* MENSAJES */}

          {error && (
            <div
              role="alert"
              style={{
                background: "#fef2f2",
                color: "#b91c1c",
                border:
                  "1px solid #fecaca",
                padding: 14,
                borderRadius: 10,
                marginBottom: 18,
              }}
            >
              {error}
            </div>
          )}

          {mensaje && (
            <div
              role="status"
              style={{
                background: "#f0fdf4",
                color: "#166534",
                border:
                  "1px solid #bbf7d0",
                padding: 14,
                borderRadius: 10,
                marginBottom: 18,
              }}
            >
              {mensaje}
            </div>
          )}

          {/* ACCIONES */}

          <div style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            borderTop:
              "1px solid var(--border)",
            paddingTop: 20,
          }}>
            <button
              type="button"
              className="btn"
              onClick={restablecer}
              style={{
                background:
                  "var(--surface-soft)",
                color: "var(--text)",
                border:
                  "1px solid var(--border)",
              }}
            >
              Restablecer alertas
            </button>

            <button
              type="submit"
              className="btn"
              disabled={guardando}
            >
              {guardando
                ? "Guardando..."
                : "Guardar configuración"}
            </button>
          </div>

          {actualizado && (
            <p style={{
              fontSize: 12,
              color: "var(--text-soft)",
              marginTop: 16,
            }}>
              Última actualización:{" "}
              {new Date(
                actualizado
              ).toLocaleString("es-AR", {
                timeZone:
                  "America/Argentina/Buenos_Aires",
              })}
            </p>
          )}

        </fieldset>
      </form>
    </section>
  );
}
