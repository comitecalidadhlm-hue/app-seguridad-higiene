
"use client";

import {
  FormEvent,
  useEffect,
  useState,
} from "react";

import { useRouter } from "next/navigation";

import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type EstadoAcceso =
  | "verificando"
  | "autorizado"
  | "denegado";

async function verificarPermisos(
  supabase: ReturnType<typeof createClient>
) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      autorizado: false,
      destino: "/login",
      mensaje: "La sesión no está disponible.",
    };
  }

  const {
    data: perfil,
    error: perfilError,
  } = await supabase
    .from("profiles")
    .select("role, activo")
    .eq("id", user.id)
    .single();

  if (perfilError || !perfil) {
    return {
      autorizado: false,
      destino: "/clientes",
      mensaje: "No se pudo verificar tu perfil.",
    };
  }

  if (perfil.activo !== true) {
    return {
      autorizado: false,
      destino: "/clientes",
      mensaje: "Tu cuenta se encuentra inactiva.",
    };
  }

  if (
    perfil.role !== "dueno" &&
    perfil.role !== "administrador"
  ) {
    return {
      autorizado: false,
      destino: "/clientes",
      mensaje:
        "No tenés permisos para crear clientes.",
    };
  }

  return {
    autorizado: true,
    destino: "",
    mensaje: "",
  };
}

export default function NuevoClientePage() {
  const router = useRouter();

  const [acceso, setAcceso] =
    useState<EstadoAcceso>("verificando");

  const [razonSocial, setRazonSocial] =
    useState("");

  const [nombreFantasia, setNombreFantasia] =
    useState("");

  const [cuit, setCuit] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [localidad, setLocalidad] = useState("");
  const [provincia, setProvincia] = useState("");

  const [guardando, setGuardando] =
    useState(false);

  const [error, setError] = useState("");

  // ==========================================
  // VERIFICACIÓN INICIAL DE ACCESO
  // ==========================================

  useEffect(() => {
    let vigente = true;

    async function comprobarAcceso() {
      try {
        const supabase = createClient();

        const permiso =
          await verificarPermisos(supabase);

        if (!vigente) return;

        if (!permiso.autorizado) {
          setAcceso("denegado");
          setError(permiso.mensaje);

          router.replace(permiso.destino);
          return;
        }

        setAcceso("autorizado");
      } catch (err) {
        console.error(
          "Error al verificar permisos:",
          err
        );

        if (vigente) {
          setAcceso("denegado");

          setError(
            "No se pudo verificar tu autorización."
          );
        }
      }
    }

    comprobarAcceso();

    return () => {
      vigente = false;
    };
  }, [router]);

  // ==========================================
  // NORMALIZACIÓN DEL CUIT
  // ==========================================

  function normalizarCuit(valor: string) {
    return valor.replace(/\D/g, "");
  }

  function formatearCuit(valor: string) {
    const limpio =
      normalizarCuit(valor).slice(0, 11);

    if (limpio.length <= 2) {
      return limpio;
    }

    if (limpio.length <= 10) {
      return `${limpio.slice(0, 2)}-${limpio.slice(2)}`;
    }

    return `${limpio.slice(0, 2)}-${limpio.slice(
      2,
      10
    )}-${limpio.slice(10)}`;
  }

  function cambiarCuit(valor: string) {
    setCuit(formatearCuit(valor));

    if (error) {
      setError("");
    }
  }

  // ==========================================
  // GUARDAR CLIENTE
  // ==========================================

  async function guardarCliente(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      guardando ||
      acceso !== "autorizado"
    ) {
      return;
    }

    setError("");

    const razonSocialLimpia =
      razonSocial.trim();

    const nombreFantasiaLimpio =
      nombreFantasia.trim();

    const cuitLimpio =
      normalizarCuit(cuit);

    const emailLimpio =
      email.trim();

    const telefonoLimpio =
      telefono.trim();

    const localidadLimpia =
      localidad.trim();

    const provinciaLimpia =
      provincia.trim();

    // VALIDACIONES

    if (!razonSocialLimpia) {
      setError("Ingresá la razón social.");
      return;
    }

    if (!cuitLimpio) {
      setError("Ingresá el CUIT.");
      return;
    }

    if (cuitLimpio.length !== 11) {
      setError(
        "El CUIT debe contener 11 dígitos."
      );
      return;
    }

    if (
      emailLimpio &&
      !emailLimpio.includes("@")
    ) {
      setError(
        "Ingresá un correo electrónico válido."
      );
      return;
    }

    setGuardando(true);

    try {
      const supabase = createClient();

      // ======================================
      // REVALIDAR PERMISOS ANTES DE GUARDAR
      // ======================================

      const permiso =
        await verificarPermisos(supabase);

      if (!permiso.autorizado) {
        setAcceso("denegado");
        setError(permiso.mensaje);

        router.replace(permiso.destino);
        return;
      }

      // ======================================
      // COMPROBAR CUIT DUPLICADO
      // ======================================

      const {
        data: clientesExistentes,
        error: errorBusqueda,
      } = await supabase
        .from("clients")
        .select(
          "id, razon_social, nombre_fantasia, cuit"
        )
        .in("cuit", [
          cuitLimpio,
          formatearCuit(cuitLimpio),
        ])
        .limit(1);

      if (errorBusqueda) {
        console.error(
          "Error al verificar CUIT:",
          errorBusqueda
        );

        setError(
          "No se pudo verificar si el CUIT ya está registrado."
        );

        return;
      }

      if (
        clientesExistentes &&
        clientesExistentes.length > 0
      ) {
        const existente =
          clientesExistentes[0];

        const nombreExistente =
          existente.razon_social ||
          existente.nombre_fantasia ||
          "Cliente existente";

        setError(
          `Ya existe un cliente registrado con este CUIT: ${nombreExistente}.`
        );

        return;
      }

      // ======================================
      // CREAR CLIENTE
      // ======================================

      const {
        data: clienteCreado,
        error: errorInsert,
      } = await supabase
        .from("clients")
        .insert({
          razon_social:
            razonSocialLimpia,

          nombre_fantasia:
            nombreFantasiaLimpio || null,

          cuit:
            cuitLimpio,

          email:
            emailLimpio || null,

          telefono:
            telefonoLimpio || null,

          localidad:
            localidadLimpia || null,

          provincia:
            provinciaLimpia || null,
        })
        .select("id")
        .single();

      if (errorInsert) {
        console.error(
          "Error al crear cliente:",
          errorInsert
        );

        if (errorInsert.code === "42501") {
          setError(
            "No tenés autorización para realizar esta operación."
          );
        } else if (
          errorInsert.code === "23505"
        ) {
          setError(
            "Existe un registro con datos únicos duplicados. Verificá el CUIT."
          );
        } else {
          setError(
            "No se pudo crear el cliente."
          );
        }

        return;
      }

      if (!clienteCreado?.id) {
        setError(
          "No se pudo confirmar la creación del cliente."
        );
        return;
      }

      router.push(
        `/clientes/${clienteCreado.id}`
      );

      router.refresh();

    } catch (err) {
      console.error(
        "Error al guardar cliente:",
        err
      );

      setError(
        "Ocurrió un error inesperado. Intentá nuevamente."
      );

    } finally {
      setGuardando(false);
    }
  }

  function cancelar() {
    router.push("/clientes");
  }

  // ==========================================
  // ESTADO DE VERIFICACIÓN
  // ==========================================

  if (acceso === "verificando") {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p style={{ margin: 0 }}>
              Verificando permisos de acceso...
            </p>
          </div>
        </main>
      </>
    );
  }

  // ==========================================
  // ACCESO DENEGADO
  // ==========================================

  if (acceso === "denegado") {
    return (
      <>
        <Nav />

        <main className="container">
          <div
            className="card"
            style={{
              textAlign: "center",
              padding: 32,
            }}
          >
            <div style={iconContainerStyle}>
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect
                  x="3"
                  y="11"
                  width="18"
                  height="11"
                  rx="2"
                />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>

            <h2>Acceso restringido</h2>

            <p style={{ color: "#6b7280" }}>
              {error ||
                "No tenés autorización para crear clientes."}
            </p>

            <button
              className="btn"
              type="button"
              onClick={cancelar}
            >
              Volver a Clientes
            </button>
          </div>
        </main>
      </>
    );
  }

  // ==========================================
  // FORMULARIO AUTORIZADO
  // ==========================================

  return (
    <>
      <Nav />

      <main className="container">
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ marginBottom: 6 }}>
            Nuevo cliente
          </h1>

          <p
            style={{
              margin: 0,
              color: "#6b7280",
            }}
          >
            Ingresá los datos principales del cliente.
          </p>
        </div>

        <form
          className="card"
          onSubmit={guardarCliente}
        >
          {/* RAZÓN SOCIAL */}

          <div style={campoStyle}>
            <label htmlFor="razonSocial">
              <strong>Razón social *</strong>
            </label>

            <input
              id="razonSocial"
              type="text"
              value={razonSocial}
              onChange={(event) =>
                setRazonSocial(event.target.value)
              }
              placeholder="Ej.: Empresa Industrial S.R.L."
              required
              disabled={guardando}
              style={inputStyle}
            />
          </div>

          {/* NOMBRE DE FANTASÍA */}

          <div style={campoStyle}>
            <label htmlFor="nombreFantasia">
              <strong>Nombre de fantasía</strong>
            </label>

            <input
              id="nombreFantasia"
              type="text"
              value={nombreFantasia}
              onChange={(event) =>
                setNombreFantasia(event.target.value)
              }
              placeholder="Ej.: Industria La Pampa"
              disabled={guardando}
              style={inputStyle}
            />

            <span style={ayudaStyle}>
              Es opcional. Utilizalo si el nombre
              comercial es distinto de la razón social.
            </span>
          </div>

          {/* CUIT */}

          <div style={campoStyle}>
            <label htmlFor="cuit">
              <strong>CUIT *</strong>
            </label>

            <input
              id="cuit"
              type="text"
              inputMode="numeric"
              value={cuit}
              onChange={(event) =>
                cambiarCuit(event.target.value)
              }
              placeholder="20-12345678-3"
              maxLength={13}
              required
              disabled={guardando}
              style={inputStyle}
            />

            <span style={ayudaStyle}>
              El sistema verificará que no exista
              otro cliente con el mismo CUIT.
            </span>
          </div>

          {/* CONTACTO */}

          <div style={filaStyle}>
            <div style={campoStyle}>
              <label htmlFor="email">
                <strong>Correo</strong>
              </label>

              <input
                id="email"
                type="email"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
                placeholder="correo@empresa.com"
                disabled={guardando}
                style={inputStyle}
              />
            </div>

            <div style={campoStyle}>
              <label htmlFor="telefono">
                <strong>Teléfono</strong>
              </label>

              <input
                id="telefono"
                type="text"
                value={telefono}
                onChange={(event) =>
                  setTelefono(event.target.value)
                }
                placeholder="2954 123456"
                disabled={guardando}
                style={inputStyle}
              />
            </div>
          </div>

          {/* UBICACIÓN */}

          <div style={filaStyle}>
            <div style={campoStyle}>
              <label htmlFor="localidad">
                <strong>Localidad</strong>
              </label>

              <input
                id="localidad"
                type="text"
                value={localidad}
                onChange={(event) =>
                  setLocalidad(event.target.value)
                }
                placeholder="Ej.: Santa Rosa"
                disabled={guardando}
                style={inputStyle}
              />
            </div>

            <div style={campoStyle}>
              <label htmlFor="provincia">
                <strong>Provincia</strong>
              </label>

              <input
                id="provincia"
                type="text"
                value={provincia}
                onChange={(event) =>
                  setProvincia(event.target.value)
                }
                placeholder="Ej.: La Pampa"
                disabled={guardando}
                style={inputStyle}
              />
            </div>
          </div>

          {/* MENSAJES DE ERROR */}

          {error && (
            <div
              role="alert"
              style={{
                marginBottom: 20,
                padding: 14,
                border: "1px solid #dc2626",
                borderRadius: 8,
                backgroundColor: "#fef2f2",
              }}
            >
              <strong
                style={{
                  display: "block",
                  marginBottom: 4,
                  color: "#991b1b",
                }}
              >
                No se pudo guardar
              </strong>

              <p
                style={{
                  margin: 0,
                  color: "#b91c1c",
                }}
              >
                {error}
              </p>
            </div>
          )}

          {/* BOTONES */}

          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              className="btn"
              onClick={cancelar}
              disabled={guardando}
            >
              Cancelar
            </button>

            <button
              type="submit"
              className="btn"
              disabled={guardando}
            >
              {guardando
                ? "Guardando..."
                : "Guardar cliente"}
            </button>
          </div>
        </form>
      </main>
    </>
  );
}

// ==========================================
// ESTILOS
// ==========================================

const filaStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(250px, 1fr))",
  gap: 16,
};

const campoStyle = {
  display: "flex",
  flexDirection: "column" as const,
  gap: 8,
  marginBottom: 20,
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box" as const,
  padding: "11px 12px",
  border: "1px solid #d1d5db",
  borderRadius: 8,
  fontSize: 15,
  backgroundColor: "#ffffff",
};

const ayudaStyle = {
  color: "#6b7280",
  fontSize: 13,
};

const iconContainerStyle = {
  width: 64,
  height: 64,
  borderRadius: 16,
  backgroundColor: "#f1f5f9",
  color: "#64748b",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  margin: "0 auto",
};
