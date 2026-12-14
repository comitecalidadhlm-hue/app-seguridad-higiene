
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Rol =
  | "dueno"
  | "administrador"
  | "tecnico"
  | "consulta";

type Establecimiento = {
  id: string;
  client_id: string;
  nombre: string;
  actividad: string | null;
  direccion: string | null;
  localidad: string | null;
  provincia: string | null;
  cantidad_trabajadores: number | null;
  superficie_m2: number | null;
  observaciones: string | null;
  activo: boolean;
};

type EstadoCarga =
  | "cargando"
  | "autorizado"
  | "restringido"
  | "error";

export default function EstablecimientoPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;
  const establecimientoId =
    params.establecimientoId as string;

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [miRol, setMiRol] =
    useState<Rol | null>(null);

  const [estado, setEstado] =
    useState<EstadoCarga>("cargando");

  const [recarga, setRecarga] =
    useState(0);

  const [rutaValidada, setRutaValidada] =
    useState("");

  const rutaActual =
    `${clientId}/${establecimientoId}`;

  useEffect(() => {
    let vigente = true;

    async function cargarEstablecimiento() {
      setEstado("cargando");
      setEstablecimiento(null);
      setMiRol(null);
      setRutaValidada("");

      const supabase = createClient();

      try {
        // 1. VERIFICAR SESIÓN

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!vigente) return;

        if (userError || !user) {
          router.replace("/login");
          return;
        }

        // 2. VERIFICAR PERFIL Y ROL

        const {
          data: perfil,
          error: perfilError,
        } = await supabase
          .from("profiles")
          .select("role, activo")
          .eq("id", user.id)
          .maybeSingle();

        if (!vigente) return;

        if (perfilError) {
          console.error(
            "Error al verificar perfil:",
            perfilError
          );

          setEstado("error");
          return;
        }

        if (!perfil || perfil.activo !== true) {
          setEstado("restringido");
          return;
        }

        const rolActual = perfil.role as Rol;

        const rolesValidos: Rol[] = [
          "dueno",
          "administrador",
          "tecnico",
          "consulta",
        ];

        if (!rolesValidos.includes(rolActual)) {
          setEstado("restringido");
          return;
        }

        // 3. CONSULTAR ESTABLECIMIENTO
        // Supabase aplica las políticas RLS.
        // No se utiliza una clave de servicio.

        const {
          data,
          error: establecimientoError,
        } = await supabase
          .from("establishments")
          .select(`
            id,
            client_id,
            nombre,
            actividad,
            direccion,
            localidad,
            provincia,
            cantidad_trabajadores,
            superficie_m2,
            observaciones,
            activo
          `)
          .eq("id", establecimientoId)
          .eq("client_id", clientId)
          .maybeSingle();

        if (!vigente) return;

        if (establecimientoError) {
          console.error(
            "Error al consultar establecimiento:",
            establecimientoError
          );

          setEstado(
            establecimientoError.code === "42501"
              ? "restringido"
              : "error"
          );

          return;
        }

        // Si RLS no permite visualizar el registro,
        // la consulta no devuelve el establecimiento.

        if (!data) {
          setEstado("restringido");
          return;
        }

        // 4. HABILITAR FICHA

        setMiRol(rolActual);
        setEstablecimiento(data as Establecimiento);
        setRutaValidada(
          `${clientId}/${establecimientoId}`
        );
        setEstado("autorizado");

      } catch (error) {
        if (!vigente) return;

        console.error(
          "Error al verificar establecimiento:",
          error
        );

        setEstado("error");
      }
    }

    if (clientId && establecimientoId) {
      cargarEstablecimiento();
    }

    return () => {
      vigente = false;
    };

  }, [
    clientId,
    establecimientoId,
    router,
    recarga,
  ]);

  // PERMISOS DE INTERFAZ

  const esGestor =
    miRol === "dueno" ||
    miRol === "administrador";

  const puedeEditar = esGestor;

  function volver() {
    router.push(
      `/clientes/${clientId}/establecimientos`
    );
  }

  // ESTADO DE CARGA

  if (
    estado === "cargando" ||
    (
      estado === "autorizado" &&
      rutaValidada !== rutaActual
    )
  ) {
    return (
      <>
        <Nav />

        <main className="container">
          <h1>Establecimientos</h1>

          <div className="card">
            <p style={{ margin: 0 }}>
              Verificando permisos y cargando
              establecimiento...
            </p>
          </div>
        </main>
      </>
    );
  }

  // ERROR DE CONSULTA

  if (estado === "error") {
    return (
      <>
        <Nav />

        <main className="container">
          <h1>Establecimientos</h1>

          <div
            className="card"
            style={mensajeStyle}
          >
            <h2>
              No se pudo completar la consulta
            </h2>

            <p style={descripcionStyle}>
              Ocurrió un problema al verificar
              los permisos o consultar el
              establecimiento.
            </p>

            <div style={accionesCentradasStyle}>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  setRecarga((valor) => valor + 1)
                }
              >
                Reintentar
              </button>

              <button
                type="button"
                className="btn"
                onClick={volver}
              >
                Volver
              </button>
            </div>
          </div>
        </main>
      </>
    );
  }

  // ACCESO RESTRINGIDO

  if (
    estado === "restringido" ||
    !establecimiento
  ) {
    return (
      <>
        <Nav />

        <main className="container">
          <h1>Establecimientos</h1>

          <div
            className="card"
            style={mensajeStyle}
          >
            <div style={iconoSeguridadStyle}>
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>

            <h2 style={{ marginBottom: 12 }}>
              Acceso restringido
            </h2>

            <p style={descripcionStyle}>
              No tenés autorización vigente para
              acceder a este establecimiento o
              el registro no se encuentra
              disponible.
            </p>

            <p style={descripcionStyle}>
              Solicitá asistencia al administrador.
            </p>

            <button
              type="button"
              className="btn"
              onClick={volver}
              style={{ marginTop: 20 }}
            >
              Volver a establecimientos
            </button>
          </div>
        </main>
      </>
    );
  }

  const baseUrl =
    `/clientes/${clientId}/establecimientos/${establecimientoId}`;

  return (
    <>
      <Nav />

      <main className="container">

        {/* ENCABEZADO */}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 20,
            flexWrap: "wrap",
            marginBottom: 20,
          }}
        >
          <div>
            <h1 style={{ marginBottom: 6 }}>
              {establecimiento.nombre}
            </h1>

            <p style={{ margin: 0 }}>
              {establecimiento.activo
                ? "Establecimiento activo"
                : "Establecimiento inactivo"}
            </p>

            {!esGestor && (
              <p
                style={{
                  color: "#64748b",
                  fontSize: 12,
                  marginTop: 8,
                  marginBottom: 0,
                }}
              >
                Acceso mediante autorización
                administrativa.
              </p>
            )}
          </div>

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
              onClick={volver}
            >
              Volver
            </button>

            {puedeEditar && (
              <Link
                className="btn"
                href={`${baseUrl}/editar`}
              >
                Editar
              </Link>
            )}
          </div>
        </div>

        {/* DATOS DEL ESTABLECIMIENTO */}

        <div
          className="card"
          style={{ marginBottom: 20 }}
        >
          <h2
            style={{
              marginTop: 0,
              marginBottom: 20,
            }}
          >
            Datos del establecimiento
          </h2>

          <div style={datosGridStyle}>
            <Dato
              titulo="Nombre"
              valor={establecimiento.nombre}
            />

            <Dato
              titulo="Actividad"
              valor={establecimiento.actividad}
            />

            <Dato
              titulo="Dirección"
              valor={establecimiento.direccion}
            />

            <Dato
              titulo="Localidad"
              valor={establecimiento.localidad}
            />

            <Dato
              titulo="Provincia"
              valor={establecimiento.provincia}
            />

            <Dato
              titulo="Cantidad de trabajadores"
              valor={
                establecimiento.cantidad_trabajadores
                  !== null
                  ? String(
                      establecimiento.cantidad_trabajadores
                    )
                  : null
              }
            />

            <Dato
              titulo="Superficie"
              valor={
                establecimiento.superficie_m2 !== null
                  ? `${establecimiento.superficie_m2} m²`
                  : null
              }
            />
          </div>
        </div>

        {/* OBSERVACIONES */}

        <div
          className="card"
          style={{ marginBottom: 20 }}
        >
          <h2
            style={{
              marginTop: 0,
              marginBottom: 20,
            }}
          >
            Observaciones
          </h2>

          <p
            style={{
              margin: 0,
              whiteSpace: "pre-wrap",
            }}
          >
            {establecimiento.observaciones ||
              "Sin observaciones cargadas."}
          </p>
        </div>

        {/* GESTIÓN DEL ESTABLECIMIENTO */}

        <div className="card">
          <h2
            style={{
              marginTop: 0,
              marginBottom: 10,
            }}
          >
            Gestión del establecimiento
          </h2>

          <p
            style={{
              color: "#64748b",
              fontSize: 13,
              marginTop: 0,
              marginBottom: 20,
            }}
          >
            {esGestor
              ? "Administración y seguimiento operativo."
              : miRol === "tecnico"
              ? "Intervención técnica según los permisos vigentes."
              : "Consulta de información según los permisos vigentes."}
          </p>

          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <Link
              href={`${baseUrl}/visitas`}
              className="btn"
            >
              Visitas
            </Link>

            <Link
              href={`${baseUrl}/actividades`}
              className="btn"
            >
              Actividades
            </Link>

            <Link
              href={`${baseUrl}/documentacion`}
              className="btn"
            >
              Documentación
            </Link>

            <Link
              href={`${baseUrl}/riesgos`}
              className="btn"
            >
              Riesgos
            </Link>

            <Link
              href={`${baseUrl}/informes`}
              className="btn"
            >
              Informes
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}

function Dato({
  titulo,
  valor,
}: {
  titulo: string;
  valor: string | null;
}) {
  return (
    <div>
      <strong>{titulo}</strong>

      <p
        style={{
          marginTop: 6,
          marginBottom: 0,
        }}
      >
        {valor || "-"}
      </p>
    </div>
  );
}

const datosGridStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 20,
};

const mensajeStyle = {
  textAlign: "center" as const,
  padding: "40px 24px",
};

const descripcionStyle = {
  color: "#64748b",
  fontSize: 14,
  lineHeight: 1.7,
  maxWidth: 480,
  margin: "8px auto",
};

const iconoSeguridadStyle = {
  width: 52,
  height: 52,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#f1f5f9",
  color: "#64748b",
  borderRadius: 14,
  margin: "0 auto 16px",
};

const accionesCentradasStyle = {
  display: "flex",
  justifyContent: "center",
  gap: 10,
  flexWrap: "wrap" as const,
  marginTop: 20,
};
