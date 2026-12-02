"use client";

import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";
import { Nav } from "@/components/Nav";
import IdentidadVisual from "@/components/IdentidadVisual";
import ParametrosGenerales from "@/components/ParametrosGenerales";
import AlertasVencimientos from "@/components/AlertasVencimientos";

const datosIniciales = {
  nombre_comercial: "",
  razon_social: "",
  cuit: "",
  actividad_principal: "",
  responsable_profesional: "",
  titulo_profesional: "",
  matricula_profesional: "",
  especialidad: "",
  correo_electronico: "",
  telefono: "",
  domicilio: "",
  localidad: "",
  provincia: "",
  codigo_postal: "",
  sitio_web: "",
};

type DatosConsultora = typeof datosIniciales;
type Campo = keyof DatosConsultora;

const grupos: {
  titulo: string;
  campos: {
    nombre: Campo;
    etiqueta: string;
    tipo?: string;
  }[];
}[] = [
  {
    titulo: "Identificación institucional",
    campos: [
      {
        nombre: "nombre_comercial",
        etiqueta: "Nombre comercial",
      },
      {
        nombre: "razon_social",
        etiqueta: "Razón social",
      },
      {
        nombre: "cuit",
        etiqueta: "CUIT",
      },
      {
        nombre: "actividad_principal",
        etiqueta: "Actividad principal",
      },
    ],
  },
  {
    titulo: "Responsable profesional",
    campos: [
      {
        nombre: "responsable_profesional",
        etiqueta: "Nombre y apellido",
      },
      {
        nombre: "titulo_profesional",
        etiqueta: "Título profesional",
      },
      {
        nombre: "matricula_profesional",
        etiqueta: "Matrícula profesional",
      },
      {
        nombre: "especialidad",
        etiqueta: "Especialidad",
      },
    ],
  },
  {
    titulo: "Datos de contacto",
    campos: [
      {
        nombre: "correo_electronico",
        etiqueta: "Correo electrónico",
        tipo: "email",
      },
      {
        nombre: "telefono",
        etiqueta: "Teléfono",
        tipo: "tel",
      },
      {
        nombre: "domicilio",
        etiqueta: "Domicilio",
      },
      {
        nombre: "localidad",
        etiqueta: "Localidad",
      },
      {
        nombre: "provincia",
        etiqueta: "Provincia",
      },
      {
        nombre: "codigo_postal",
        etiqueta: "Código postal",
      },
      {
        nombre: "sitio_web",
        etiqueta: "Sitio web",
        tipo: "url",
      },
    ],
  },
];

const secciones = [
  {
    id: "consultora",
    icono: "building-2",
    titulo: "Datos de la consultora",
    descripcion:
      "Información institucional, razón social, CUIT, domicilio y datos de contacto.",
    detalle:
      "Administración de los datos institucionales.",
  },
  {
    id: "identidad",
    icono: "palette",
    titulo: "Identidad visual",
    descripcion:
      "Logotipo, colores e imagen institucional.",
    detalle:
      "Permitirá personalizar la identidad visual de la consultora y sus documentos.",
  },
  {
    id: "parametros",
    icono: "settings",
    titulo: "Parámetros generales",
    descripcion:
      "Configuración operativa y preferencias del sistema.",
    detalle:
      "Permitirá definir los parámetros generales de funcionamiento de la aplicación.",
  },
  {
    id: "alertas",
    icono: "bell",
    titulo: "Alertas y vencimientos",
    descripcion:
      "Plazos de aviso, actividades pendientes y documentación.",
    detalle:
      "Permitirá configurar los períodos de anticipación para alertas y vencimientos.",
  },
  {
    id: "integraciones",
    icono: "database",
    titulo: "Integraciones",
    descripcion:
      "Google Sheets y servicios externos.",
    detalle:
      "Permitirá administrar las integraciones autorizadas del sistema.",
  },
  {
    id: "informes",
    icono: "file-text",
    titulo: "Informes y documentos",
    descripcion:
      "Plantillas, encabezados y presentación de informes.",
    detalle:
      "Permitirá configurar los formatos institucionales de los informes técnicos.",
  },
];

export default function ConfiguracionPage() {
  const router = useRouter();

  const [cargando, setCargando] = useState(true);
  const [autorizado, setAutorizado] = useState(false);
  const [error, setError] = useState("");

  const [seccionActiva, setSeccionActiva] =
    useState<string | null>(null);

  const [datos, setDatos] =
    useState<DatosConsultora>(datosIniciales);

  const [cargandoDatos, setCargandoDatos] =
    useState(false);

  const [datosCargados, setDatosCargados] =
    useState(false);

  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [errorFormulario, setErrorFormulario] =
    useState("");

  const [ultimaActualizacion, setUltimaActualizacion] =
    useState("");

  useEffect(() => {
    let activo = true;

    async function verificarAcceso() {
      try {
        const supabase = createClient();

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!activo) return;

        if (userError || !user) {
          router.replace("/login");
          return;
        }

        const {
          data: perfil,
          error: perfilError,
        } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (!activo) return;

        if (perfilError || !perfil) {
          setError(
            "No se pudieron verificar los permisos."
          );
          return;
        }

        if (perfil.role !== "dueno") {
          setError(
            "No tenés permisos para acceder a Configuración."
          );
          return;
        }

        setAutorizado(true);
      } catch {
        if (activo) {
          setError(
            "No se pudo verificar el acceso al sistema."
          );
        }
      } finally {
        if (activo) setCargando(false);
      }
    }

    verificarAcceso();

    return () => {
      activo = false;
    };
  }, [router]);

  async function cargarConsultora() {
    setCargandoDatos(true);
    setDatosCargados(false);
    setErrorFormulario("");
    setMensaje("");

    try {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("configuracion_consultora")
        .select("*")
        .eq("id", 1)
        .single();

      if (error || !data) {
        throw error || new Error("Registro no encontrado.");
      }

      const nuevosDatos = { ...datosIniciales };

      for (const campo of Object.keys(
        datosIniciales
      ) as Campo[]) {
        nuevosDatos[campo] = String(
          data[campo] ?? ""
        );
      }

      setDatos(nuevosDatos);

      setUltimaActualizacion(
        data.actualizado_en || ""
      );

      setDatosCargados(true);
    } catch (error) {
      console.error(error);

      setErrorFormulario(
        "No se pudieron cargar los datos institucionales."
      );
    } finally {
      setCargandoDatos(false);
    }
  }

  async function abrirSeccion(id: string) {
    if (guardando || cargandoDatos) return;

    if (seccionActiva === id) {
      setSeccionActiva(null);
      return;
    }

    setSeccionActiva(id);
    setMensaje("");
    setErrorFormulario("");

    if (id === "consultora") {
      await cargarConsultora();
    }
  }

  function actualizarCampo(
    campo: Campo,
    valor: string
  ) {
    setDatos((anteriores) => ({
      ...anteriores,
      [campo]: valor,
    }));

    setMensaje("");
  }

  async function guardarConsultora(
    evento: FormEvent<HTMLFormElement>
  ) {
    evento.preventDefault();

    if (
      guardando ||
      !datosCargados ||
      !autorizado
    ) {
      return;
    }

    setGuardando(true);
    setMensaje("");
    setErrorFormulario("");

    try {
      const supabase = createClient();

      const datosLimpios = {
        ...datosIniciales,
      };

      for (const campo of Object.keys(
        datosIniciales
      ) as Campo[]) {
        datosLimpios[campo] =
          datos[campo].trim();
      }

      const { data, error } = await supabase
        .from("configuracion_consultora")
        .update(datosLimpios)
        .eq("id", 1)
        .select("actualizado_en")
        .single();

      if (error || !data) {
        throw error || new Error("No se guardaron los datos.");
      }

      setDatos(datosLimpios);

      setUltimaActualizacion(
        data.actualizado_en || ""
      );

      setMensaje(
        "Los datos de la consultora se guardaron correctamente."
      );
    } catch (error) {
      console.error(error);

      setErrorFormulario(
        "No se pudieron guardar los cambios. Verificá los permisos y la conexión."
      );
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <main className="container">
        <div className="card">
          Verificando permisos de acceso...
        </div>
      </main>
    );
  }

  if (!autorizado) {
    return (
      <main className="container">
        <div className="card">
          <h2>Acceso restringido</h2>
          <p>
            {error || "Acceso no autorizado."}
          </p>
          <Link
            href="/dashboard"
            className="btn"
          >
            Volver al inicio
          </Link>
        </div>
      </main>
    );
  }

  const seccion = secciones.find(
    (item) => item.id === seccionActiva
  );

  return (
    <>
      <Nav />

      <main className="container">
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 16,
            marginBottom: 24,
          }}
        >
          <div>
            <h1 style={{ margin: "0 0 8px" }}>
              Configuración
            </h1>

            <p
              style={{
                margin: 0,
                color: "#64748b",
              }}
            >
              Administración general del sistema
            </p>
          </div>

          <Link
            href="/dashboard"
            className="btn"
          >
            Volver al inicio
          </Link>
        </header>

        {!seccionActiva ? (
          <>
            <div
              className="card"
              style={{
                background: "var(--primary-soft)",
                border: "1px solid color-mix(in srgb, var(--primary) 35%, white)",
                marginBottom: 24,
              }}
            >
              <strong
                style={{ color: "color-mix(in srgb, var(--primary) 35%, #172033)" }}
              >
                Panel de administración
              </strong>

              <p
                style={{
                  margin: "8px 0 0",
                  color: "#475569",
                  lineHeight: 1.5,
                }}
              >
                Espacio reservado al Superadministrador
                para gestionar los parámetros generales
                de Seguridad e Higiene.
              </p>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
                gap: 18,
              }}
            >
              {secciones.map((item) => (
                <section
                  key={item.id}
                  className="card"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 14,
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 14,
                      background: "var(--primary-soft)",
                      color: "color-mix(in srgb, var(--primary) 35%, #172033)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icono nombre={item.icono} />
                  </div>

                  <h3 style={{ margin: 0 }}>
                    {item.titulo}
                  </h3>

                  <p
                    style={{
                      margin: 0,
                      color: "#64748b",
                      fontSize: 14,
                      lineHeight: 1.6,
                      flex: 1,
                    }}
                  >
                    {item.descripcion}
                  </p>

                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      abrirSeccion(item.id)
                    }
                    style={{ width: "100%" }}
                  >
                    Ver configuración
                  </button>
                </section>
              ))}
            </div>
          </>
        ) : (
          <>
            <div
              style={{
                marginBottom: 20,
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <button
                type="button"
                className="btn"
                disabled={guardando || cargandoDatos}
                onClick={() =>
                  setSeccionActiva(null)
                }
                style={{
                  background: "#e2e8f0",
                  color: "#334155",
                }}
              >
                ← Configuración
              </button>

              <span style={{ color: "#64748b" }}>
                {seccion?.titulo}
              </span>
            </div>

            {seccionActiva === "consultora" ? (
              <section className="card">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    marginBottom: 24,
                  }}
                >
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 14,
                      background: "var(--primary-soft)",
                      color: "color-mix(in srgb, var(--primary) 35%, #172033)",
                      display: "grid",
                      placeItems: "center",
                      flexShrink: 0,
                    }}
                  >
                    <Icono nombre="building-2" />
                  </div>

                  <div>
                    <h2
                      style={{
                        margin: "0 0 6px",
                      }}
                    >
                      Perfil institucional
                    </h2>

                    <p
                      style={{
                        margin: 0,
                        color: "#64748b",
                        fontSize: 14,
                      }}
                    >
                      Datos de identificación profesional
                      e institucional.
                    </p>
                  </div>
                </div>

                {cargandoDatos ? (
                  <p>Cargando datos institucionales...</p>
                ) : (
                  <>
                    {errorFormulario && (
                      <div
                        role="alert"
                        style={{
                          padding: 14,
                          background: "#fef2f2",
                          color: "#b91c1c",
                          border: "1px solid #fecaca",
                          borderRadius: 10,
                          marginBottom: 20,
                        }}
                      >
                        {errorFormulario}
                      </div>
                    )}

                    {!datosCargados ? (
                      <button
                        type="button"
                        className="btn"
                        onClick={cargarConsultora}
                      >
                        Reintentar carga
                      </button>
                    ) : (
                      <form onSubmit={guardarConsultora}>
                        {grupos.map((grupo) => (
                          <fieldset
                            key={grupo.titulo}
                            disabled={guardando}
                            style={{
                              border: 0,
                              borderTop: "1px solid #e2e8f0",
                              padding: "20px 0 8px",
                              margin: "0 0 16px",
                              minWidth: 0,
                            }}
                          >
                            <legend
                              style={{
                                fontSize: 16,
                                fontWeight: 700,
                                color: "#172554",
                                paddingRight: 12,
                              }}
                            >
                              {grupo.titulo}
                            </legend>

                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns:
                                  "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
                                gap: "8px 20px",
                              }}
                            >
                              {grupo.campos.map((campo) => (
                                <div key={campo.nombre}>
                                  <label
                                    htmlFor={campo.nombre}
                                    style={{
                                      display: "block",
                                      fontWeight: 600,
                                      fontSize: 14,
                                      marginBottom: 5,
                                    }}
                                  >
                                    {campo.etiqueta}
                                  </label>

                                  <input
                                    id={campo.nombre}
                                    name={campo.nombre}
                                    className="input"
                                    type={campo.tipo || "text"}
                                    value={datos[campo.nombre]}
                                    onChange={(evento) =>
                                      actualizarCampo(
                                        campo.nombre,
                                        evento.target.value
                                      )
                                    }
                                    placeholder={
                                      campo.nombre === "sitio_web"
                                        ? "https://"
                                        : ""
                                    }
                                    style={{
                                      width: "100%",
                                    }}
                                  />
                                </div>
                              ))}
                            </div>
                          </fieldset>
                        ))}

                        {mensaje && (
                          <div
                            role="status"
                            style={{
                              background: "#f0fdf4",
                              color: "#166534",
                              border: "1px solid #bbf7d0",
                              borderRadius: 10,
                              padding: 14,
                              marginBottom: 18,
                            }}
                          >
                            {mensaje}
                          </div>
                        )}

                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: 14,
                            borderTop: "1px solid #e2e8f0",
                            paddingTop: 20,
                          }}
                        >
                          <span
                            style={{
                              color: "#64748b",
                              fontSize: 13,
                            }}
                          >
                            {ultimaActualizacion
                              ? `Última actualización: ${new Date(
                                  ultimaActualizacion
                                ).toLocaleString("es-AR", {
                                  timeZone:
                                    "America/Argentina/Buenos_Aires",
                                })}`
                              : "Sin actualizaciones registradas"}
                          </span>

                          <button
                            type="submit"
                            className="btn"
                            disabled={guardando}
                          >
                            {guardando
                              ? "Guardando..."
                              : "Guardar cambios"}
                          </button>
                        </div>
                      </form>
                    )}
                  </>
                )}
              </section>
            ) : seccionActiva === "identidad" ? (
              <IdentidadVisual />
            ) : seccionActiva === "parametros" ? (
              <ParametrosGenerales />
            ) : seccionActiva === "alertas" ? (
              <AlertasVencimientos />
            ) : (
              <section className="card">
                <div
                  style={{
                    color: "color-mix(in srgb, var(--primary) 35%, #172033)",
                    marginBottom: 14,
                  }}
                >
                  <Icono
                    nombre={seccion?.icono || "settings"}
                  />
                </div>

                <h2>{seccion?.titulo}</h2>

                <p
                  style={{
                    color: "#64748b",
                    lineHeight: 1.6,
                  }}
                >
                  {seccion?.detalle}
                </p>

                <div
                  style={{
                    background: "var(--primary-soft)",
                    border: "1px solid color-mix(in srgb, var(--primary) 35%, white)",
                    borderRadius: 10,
                    padding: 14,
                    color: "color-mix(in srgb, var(--primary) 35%, #172033)",
                  }}
                >
                  Próxima implementación
                </div>
              </section>
            )}
          </>
        )}

        <footer
          style={{
            marginTop: 32,
            paddingTop: 16,
            borderTop: "1px solid #e2e8f0",
            color: "#64748b",
            fontSize: 13,
          }}
        >
          Seguridad e Higiene · Configuración V1.5
        </footer>
      </main>
    </>
  );
}

function Icono({ nombre }: { nombre: string }) {
  const trazos: Record<string, ReactNode> = {
    "building-2": (
      <>
        <rect
          x="4"
          y="3"
          width="16"
          height="18"
          rx="2"
        />
        <path d="M9 21v-5h6v5M9 7h.01M15 7h.01M9 11h.01M15 11h.01" />
      </>
    ),
    palette: (
      <>
        <path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.4-3.4 1.5 1.5 0 0 1 1.1-2.6H18a3 3 0 0 0 3-3c0-5-4-9-9-9Z" />
        <path d="M7.5 11h.01M10 7h.01M15 7h.01M18 11h.01" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </>
    ),
    database: (
      <>
        <ellipse
          cx="12"
          cy="5"
          rx="8"
          ry="3"
        />
        <path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0" />
      </>
    ),
    "file-text": (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6M8 13h8M8 17h8" />
      </>
    ),
  };

  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {trazos[nombre]}
    </svg>
  );
}
