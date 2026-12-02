
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase";

const valoresIniciales = {
  pais: "Argentina",
  zona_horaria: "America/Argentina/Buenos_Aires",
  idioma: "es-AR",
  moneda: "ARS",
  formato_fecha: "DD/MM/YYYY",
  inicio_semana: 1,
  dias_laborables: [1, 2, 3, 4, 5],
  hora_inicio: "08:00",
  hora_fin: "16:00",
  prefijo_informes: "INF",
  prefijo_inspecciones: "INS",
  prefijo_actividades: "ACT",
};

type Parametros = typeof valoresIniciales;

const dias = [
  { id: 1, nombre: "Lunes", corto: "Lun" },
  { id: 2, nombre: "Martes", corto: "Mar" },
  { id: 3, nombre: "Miércoles", corto: "Mié" },
  { id: 4, nombre: "Jueves", corto: "Jue" },
  { id: 5, nombre: "Viernes", corto: "Vie" },
  { id: 6, nombre: "Sábado", corto: "Sáb" },
  { id: 7, nombre: "Domingo", corto: "Dom" },
];

const prefijos = [
  {
    campo: "prefijo_informes",
    nombre: "Informes técnicos",
  },
  {
    campo: "prefijo_inspecciones",
    nombre: "Inspecciones",
  },
  {
    campo: "prefijo_actividades",
    nombre: "Actividades",
  },
] as const;

const estiloGrid = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
  gap: "8px 20px",
};

const estiloGrupo = {
  border: 0,
  borderTop: "1px solid var(--border)",
  padding: "20px 0 8px",
  margin: "0 0 20px",
  minWidth: 0,
};

export default function ParametrosGenerales() {
  const [datos, setDatos] =
    useState<Parametros>(valoresIniciales);

  const [cargando, setCargando] = useState(true);
  const [cargado, setCargado] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [actualizado, setActualizado] = useState("");

  async function cargar() {
    setCargando(true);
    setCargado(false);
    setError("");
    setMensaje("");

    try {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("configuracion_general")
        .select("*")
        .eq("id", 1)
        .single();

      if (error || !data) {
        throw error ||
          new Error("Configuración no encontrada.");
      }

      setDatos({
        pais: data.pais,
        zona_horaria: data.zona_horaria,
        idioma: data.idioma,
        moneda: data.moneda,
        formato_fecha: data.formato_fecha,
        inicio_semana: data.inicio_semana,
        dias_laborables: data.dias_laborables,
        hora_inicio: data.hora_inicio.slice(0, 5),
        hora_fin: data.hora_fin.slice(0, 5),
        prefijo_informes: data.prefijo_informes,
        prefijo_inspecciones: data.prefijo_inspecciones,
        prefijo_actividades: data.prefijo_actividades,
      });

      setActualizado(data.actualizado_en);
      setCargado(true);

    } catch (e) {
      console.error(e);

      setError(
        "No se pudieron cargar los parámetros generales."
      );
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    void cargar();
  }, []);

  function actualizar<K extends keyof Parametros>(
    campo: K,
    valor: Parametros[K]
  ) {
    setDatos((anteriores) => ({
      ...anteriores,
      [campo]: valor,
    }));

    setMensaje("");
    setError("");
  }

  function cambiarDia(dia: number) {
    setDatos((anteriores) => {
      const seleccionados =
        anteriores.dias_laborables.includes(dia)
          ? anteriores.dias_laborables.filter(
              (item) => item !== dia
            )
          : [...anteriores.dias_laborables, dia];

      return {
        ...anteriores,
        dias_laborables: seleccionados.sort(
          (a, b) => a - b
        ),
      };
    });

    setMensaje("");
    setError("");
  }

  function restablecer() {
    setDatos({
      ...valoresIniciales,
      dias_laborables: [
        ...valoresIniciales.dias_laborables,
      ],
    });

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

    if (!datos.pais.trim()) {
      setError("Ingresá el país.");
      return;
    }

    if (datos.dias_laborables.length === 0) {
      setError(
        "Seleccioná al menos un día laborable."
      );
      return;
    }

    if (
      !datos.hora_inicio ||
      !datos.hora_fin ||
      datos.hora_inicio === datos.hora_fin
    ) {
      setError(
        "Los horarios de inicio y finalización deben ser válidos y diferentes."
      );
      return;
    }

    const listaPrefijos = [
      datos.prefijo_informes,
      datos.prefijo_inspecciones,
      datos.prefijo_actividades,
    ];

    if (
      listaPrefijos.some(
        (prefijo) => !/^[A-Z]{1,6}$/.test(prefijo)
      )
    ) {
      setError(
        "Los prefijos deben contener entre 1 y 6 letras mayúsculas."
      );
      return;
    }

    if (new Set(listaPrefijos).size !== 3) {
      setError(
        "Cada tipo de registro debe tener un prefijo diferente."
      );
      return;
    }

    setGuardando(true);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Sesión no válida.");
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
          "No tenés permisos para modificar los parámetros."
        );
      }

      const datosLimpios = {
        ...datos,
        pais: datos.pais.trim(),
        dias_laborables: [
          ...new Set(datos.dias_laborables),
        ].sort((a, b) => a - b),
      };

      const { data, error } = await supabase
        .from("configuracion_general")
        .update(datosLimpios)
        .eq("id", 1)
        .select("actualizado_en")
        .single();

      if (error || !data) {
        throw error ||
          new Error("No se guardaron los cambios.");
      }

      setDatos(datosLimpios);
      setActualizado(data.actualizado_en);

      setMensaje(
        "Los parámetros generales se guardaron correctamente."
      );

      window.dispatchEvent(
        new Event("parametros-actualizados")
      );

    } catch (e) {
      console.error(e);

      setError(
        e instanceof Error
          ? e.message
          : "No se pudieron guardar los parámetros generales."
      );

    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <section className="card">
        Cargando parámetros generales...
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

  const jornadaNocturna =
    datos.hora_fin < datos.hora_inicio;

  const anio = new Intl.DateTimeFormat("es-AR", {
    year: "numeric",
    timeZone: datos.zona_horaria,
  }).format(new Date());

  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>
        Parámetros generales
      </h2>

      <p style={{ color: "var(--text-soft)" }}>
        Configuración regional, calendario laboral
        e identificación de registros.
      </p>

      <form onSubmit={guardar}>
        <fieldset
          disabled={guardando}
          style={{
            border: 0,
            margin: 0,
            padding: 0,
            minWidth: 0,
          }}
        >

          {/* CONFIGURACIÓN REGIONAL */}

          <fieldset style={estiloGrupo}>
            <legend>
              <strong>Configuración regional</strong>
            </legend>

            <div style={estiloGrid}>
              <label>
                País

                <input
                  className="input"
                  required
                  maxLength={80}
                  value={datos.pais}
                  onChange={(e) =>
                    actualizar(
                      "pais",
                      e.target.value
                    )
                  }
                />
              </label>

              <label>
                Zona horaria

                <select
                  className="input"
                  value={datos.zona_horaria}
                  onChange={(e) =>
                    actualizar(
                      "zona_horaria",
                      e.target.value
                    )
                  }
                >
                  <option value="America/Argentina/Buenos_Aires">
                    Argentina — Buenos Aires
                  </option>

                  <option value="America/Montevideo">
                    Uruguay — Montevideo
                  </option>

                  <option value="America/Santiago">
                    Chile — Santiago
                  </option>

                  <option value="America/Sao_Paulo">
                    Brasil — São Paulo
                  </option>

                  <option value="America/Asuncion">
                    Paraguay — Asunción
                  </option>

                  <option value="America/Lima">
                    Perú — Lima
                  </option>

                  <option value="America/Bogota">
                    Colombia — Bogotá
                  </option>

                  <option value="UTC">
                    UTC
                  </option>
                </select>
              </label>

              <label>
                Idioma

                <select
                  className="input"
                  value={datos.idioma}
                  onChange={(e) =>
                    actualizar(
                      "idioma",
                      e.target.value
                    )
                  }
                >
                  <option value="es-AR">
                    Español — Argentina
                  </option>

                  <option value="es">
                    Español
                  </option>
                </select>
              </label>

              <label>
                Moneda de referencia

                <select
                  className="input"
                  value={datos.moneda}
                  onChange={(e) =>
                    actualizar(
                      "moneda",
                      e.target.value
                    )
                  }
                >
                  <option value="ARS">
                    Peso argentino — ARS
                  </option>

                  <option value="USD">
                    Dólar estadounidense — USD
                  </option>

                  <option value="EUR">
                    Euro — EUR
                  </option>

                  <option value="UYU">
                    Peso uruguayo — UYU
                  </option>

                  <option value="CLP">
                    Peso chileno — CLP
                  </option>

                  <option value="BRL">
                    Real brasileño — BRL
                  </option>

                  <option value="PYG">
                    Guaraní paraguayo — PYG
                  </option>
                </select>
              </label>

              <label>
                Formato de fecha

                <select
                  className="input"
                  value={datos.formato_fecha}
                  onChange={(e) =>
                    actualizar(
                      "formato_fecha",
                      e.target.value
                    )
                  }
                >
                  <option value="DD/MM/YYYY">
                    DD/MM/AAAA
                  </option>

                  <option value="YYYY-MM-DD">
                    AAAA-MM-DD
                  </option>

                  <option value="MM/DD/YYYY">
                    MM/DD/AAAA
                  </option>
                </select>
              </label>

              <label>
                Inicio de semana

                <select
                  className="input"
                  value={datos.inicio_semana}
                  onChange={(e) =>
                    actualizar(
                      "inicio_semana",
                      Number(e.target.value)
                    )
                  }
                >
                  {dias.map((dia) => (
                    <option
                      key={dia.id}
                      value={dia.id}
                    >
                      {dia.nombre}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </fieldset>

          {/* CALENDARIO LABORAL */}

          <fieldset style={estiloGrupo}>
            <legend>
              <strong>Calendario laboral</strong>
            </legend>

            <p style={{
              color: "var(--text-soft)",
              fontSize: 14,
            }}>
              Seleccioná los días habituales
              de trabajo de la consultora.
            </p>

            <div style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 22,
            }}>
              {dias.map((dia) => {
                const seleccionado =
                  datos.dias_laborables.includes(
                    dia.id
                  );

                return (
                  <button
                    key={dia.id}
                    type="button"
                    aria-pressed={seleccionado}
                    aria-label={dia.nombre}
                    onClick={() =>
                      cambiarDia(dia.id)
                    }
                    className="btn"
                    style={{
                      flex: "1 0 65px",
                      background: seleccionado
                        ? "var(--primary)"
                        : "var(--surface-soft)",
                      color: seleccionado
                        ? "var(--primary-text)"
                        : "var(--text)",
                      border:
                        "1px solid var(--border)",
                    }}
                  >
                    {dia.corto}
                  </button>
                );
              })}
            </div>

            <div style={estiloGrid}>
              <label>
                Inicio de jornada

                <input
                  className="input"
                  type="time"
                  required
                  value={datos.hora_inicio}
                  onChange={(e) =>
                    actualizar(
                      "hora_inicio",
                      e.target.value
                    )
                  }
                />
              </label>

              <label>
                Finalización de jornada

                <input
                  className="input"
                  type="time"
                  required
                  value={datos.hora_fin}
                  onChange={(e) =>
                    actualizar(
                      "hora_fin",
                      e.target.value
                    )
                  }
                />
              </label>
            </div>

            {jornadaNocturna && (
              <p style={{
                color: "var(--text-soft)",
                fontSize: 13,
              }}>
                La jornada finaliza al día siguiente.
              </p>
            )}

            <div style={{
              padding: 14,
              borderRadius: 10,
              background: "var(--primary-soft)",
              color: "var(--text)",
              fontSize: 13,
            }}>
              El calendario laboral constituye
              una referencia de planificación.
              No restringe el acceso al sistema
              ni modifica vencimientos legales.
            </div>
          </fieldset>

          {/* IDENTIFICACIÓN DE REGISTROS */}

          <fieldset style={estiloGrupo}>
            <legend>
              <strong>
                Identificación de registros
              </strong>
            </legend>

            <p style={{
              color: "var(--text-soft)",
              fontSize: 14,
            }}>
              Definí los prefijos para la futura
              numeración automática.
            </p>

            <div style={estiloGrid}>
              {prefijos.map((item) => (
                <div
                  key={item.campo}
                  style={{
                    padding: 16,
                    border:
                      "1px solid var(--border)",
                    borderRadius: 12,
                  }}
                >
                  <label>
                    <strong>{item.nombre}</strong>

                    <input
                      className="input"
                      required
                      maxLength={6}
                      pattern="[A-Z]{1,6}"
                      value={datos[item.campo]}
                      onChange={(e) =>
                        actualizar(
                          item.campo,
                          e.target.value
                            .toUpperCase()
                            .replace(/[^A-Z]/g, "")
                        )
                      }
                    />
                  </label>

                  <div style={{
                    background:
                      "var(--primary-soft)",
                    color: "var(--text)",
                    padding: 12,
                    borderRadius: 8,
                    fontWeight: 700,
                    textAlign: "center",
                  }}>
                    {datos[item.campo] || "XXX"}
                    -{anio}-00001
                  </div>

                  <p style={{
                    fontSize: 12,
                    color: "var(--text-soft)",
                    marginBottom: 0,
                  }}>
                    Ejemplo de identificación
                  </p>
                </div>
              ))}
            </div>
          </fieldset>

          {/* MENSAJES */}

          {error && (
            <div
              role="alert"
              style={{
                background: "#fef2f2",
                color: "#b91c1c",
                border: "1px solid #fecaca",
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
                border: "1px solid #bbf7d0",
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
                background: "var(--surface-soft)",
                color: "var(--text)",
                border:
                  "1px solid var(--border)",
              }}
            >
              Restablecer parámetros
            </button>

            <button
              type="submit"
              className="btn"
              disabled={guardando}
            >
              {guardando
                ? "Guardando..."
                : "Guardar parámetros"}
            </button>
          </div>

          {actualizado && (
            <p style={{
              fontSize: 12,
              color: "var(--text-soft)",
              marginTop: 16,
            }}>
              Última actualización:{" "}
              {new Date(actualizado).toLocaleString(
                "es-AR",
                {
                  timeZone: datos.zona_horaria,
                }
              )}
            </p>
          )}

        </fieldset>
      </form>
    </section>
  );
}
