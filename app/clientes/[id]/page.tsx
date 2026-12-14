
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Rol =
  | "dueno"
  | "administrador"
  | "tecnico"
  | "consulta";

type Cliente = {
  id: string;
  razon_social: string | null;
  nombre_fantasia: string | null;
  cuit: string | null;
  email: string | null;
  telefono: string | null;
  direccion: string | null;
  localidad: string | null;
  provincia: string | null;
  observaciones: string | null;
  activo: boolean;
};

type Establecimiento = {
  id: string;
  nombre: string;
};

type ModuloEstablecimiento =
  | "visitas"
  | "actividades"
  | "documentacion"
  | "riesgos";

export default function ClienteDetallePage() {
  const params = useParams();
  const router = useRouter();

  const id = params.id as string;

  const [miRol, setMiRol] =
    useState<Rol | null>(null);

  const [cliente, setCliente] =
    useState<Cliente | null>(null);

  const [establecimientos, setEstablecimientos] =
    useState<Establecimiento[]>([]);

  const [cargando, setCargando] =
    useState(true);

  const [eliminando, setEliminando] =
    useState(false);

  const [accesoDenegado, setAccesoDenegado] =
    useState(false);

  const [error, setError] =
    useState("");

  const [mensajeEliminar, setMensajeEliminar] =
    useState("");

  const esSuperadmin = miRol === "dueno";

  const esGestor =
    miRol === "dueno" ||
    miRol === "administrador";

  const puedeEditar = esGestor;
  const puedeEliminar = esSuperadmin;
  const puedeCrearEstablecimiento = esGestor;

  /*
   * VERIFICACIÓN DE SESIÓN,
   * PERFIL Y ACCESO AL CLIENTE
   */

  useEffect(() => {
    let cancelado = false;

    async function cargarDatos() {
      setCargando(true);
      setError("");
      setMensajeEliminar("");
      setAccesoDenegado(false);
      setCliente(null);
      setEstablecimientos([]);
      setMiRol(null);

      const supabase = createClient();

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (cancelado) return;

        if (userError || !user) {
          router.replace("/login");
          return;
        }

        /*
         * PERFIL DEL USUARIO
         */

        const {
          data: perfil,
          error: perfilError,
        } = await supabase
          .from("profiles")
          .select("role, activo")
          .eq("id", user.id)
          .maybeSingle();

        if (cancelado) return;

        if (
          perfilError ||
          !perfil ||
          !perfil.activo
        ) {
          setAccesoDenegado(true);
          return;
        }

        const rolesValidos: Rol[] = [
          "dueno",
          "administrador",
          "tecnico",
          "consulta",
        ];

        const rolActual = perfil.role as Rol;

        if (!rolesValidos.includes(rolActual)) {
          setAccesoDenegado(true);
          return;
        }

        setMiRol(rolActual);

        /*
         * CLIENTE
         *
         * Supabase debe aplicar las políticas RLS
         * y devolver únicamente clientes autorizados.
         */

        const {
          data: clienteData,
          error: clienteError,
        } = await supabase
          .from("clients")
          .select(`
            id,
            razon_social,
            nombre_fantasia,
            cuit,
            email,
            telefono,
            direccion,
            localidad,
            provincia,
            observaciones,
            activo
          `)
          .eq("id", id)
          .maybeSingle();

        if (cancelado) return;

        if (clienteError) {
          console.error(
            "Error al verificar cliente:",
            clienteError
          );

          if (clienteError.code === "42501") {
            setAccesoDenegado(true);
          } else {
            setError(
              "No se pudo verificar el acceso al cliente."
            );
          }

          return;
        }

        if (!clienteData) {
          setAccesoDenegado(true);
          return;
        }

        /*
         * ESTABLECIMIENTOS AUTORIZADOS
         */

        const {
          data: establecimientosData,
          error: establecimientosError,
        } = await supabase
          .from("establishments")
          .select("id, nombre")
          .eq("client_id", id)
          .order("nombre", {
            ascending: true,
          });

        if (cancelado) return;

        if (establecimientosError) {
          console.error(
            "Error al cargar establecimientos:",
            establecimientosError
          );

          setError(
            "No se pudieron verificar los establecimientos autorizados."
          );

          return;
        }

        setCliente(clienteData);

        setEstablecimientos(
          establecimientosData ?? []
        );

      } catch (err) {
        console.error(err);

        if (!cancelado) {
          setError(
            "No se pudo completar la verificación de acceso."
          );
        }

      } finally {
        if (!cancelado) {
          setCargando(false);
        }
      }
    }

    if (id) {
      cargarDatos();
    }

    return () => {
      cancelado = true;
    };

  }, [id, router]);

  /*
   * NAVEGACIÓN A MÓDULOS
   */

  function navegarModulo(
    modulo: ModuloEstablecimiento
  ) {
    if (
      !cliente ||
      accesoDenegado ||
      establecimientos.length === 0
    ) {
      return;
    }

    if (establecimientos.length === 1) {
      const establecimiento =
        establecimientos[0];

      router.push(
        `/clientes/${cliente.id}/establecimientos/${establecimiento.id}/${modulo}`
      );

      return;
    }

    router.push(
      `/clientes/${cliente.id}/establecimientos`
    );
  }

  /*
   * ELIMINACIÓN DE CLIENTE
   *
   * Exclusiva del Superadministrador.
   */

  async function eliminarCliente() {
    if (
      !cliente ||
      eliminando ||
      !puedeEliminar ||
      accesoDenegado
    ) {
      return;
    }

    setMensajeEliminar("");
    setEliminando(true);

    const supabase = createClient();

    try {
      /*
       * REVALIDAR PERMISOS
       */

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.replace("/login");
        return;
      }

      const {
        data: perfil,
        error: perfilError,
      } = await supabase
        .from("profiles")
        .select("role, activo")
        .eq("id", user.id)
        .maybeSingle();

      if (
        perfilError ||
        !perfil ||
        !perfil.activo ||
        perfil.role !== "dueno"
      ) {
        setMensajeEliminar(
          "No tenés permisos para eliminar clientes."
        );

        return;
      }

      /*
       * VERIFICAR ESTABLECIMIENTOS
       */

      const {
        count: cantidadEstablecimientos,
        error: errorEstablecimientos,
      } = await supabase
        .from("establishments")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("client_id", cliente.id);

      if (errorEstablecimientos) {
        setMensajeEliminar(
          "No se pudieron verificar los establecimientos asociados."
        );

        return;
      }

      if ((cantidadEstablecimientos ?? 0) > 0) {
        setMensajeEliminar(
          `No se puede eliminar este cliente porque tiene ${cantidadEstablecimientos} ${
            cantidadEstablecimientos === 1
              ? "establecimiento asociado"
              : "establecimientos asociados"
          }.`
        );

        return;
      }

      const nombreCliente =
        cliente.razon_social ||
        cliente.nombre_fantasia ||
        "este cliente";

      const confirmar = window.confirm(
        `¿Seguro que querés eliminar "${nombreCliente}"?\n\nEsta acción no se puede deshacer.`
      );

      if (!confirmar) {
        return;
      }

      /*
       * ELIMINACIÓN SUJETA A RLS
       */

      const {
        data: clienteEliminado,
        error: errorEliminar,
      } = await supabase
        .from("clients")
        .delete()
        .eq("id", cliente.id)
        .select("id");

      if (errorEliminar) {
        console.error(errorEliminar);

        setMensajeEliminar(
          "No se pudo eliminar el cliente. Verificá los permisos y los registros asociados."
        );

        return;
      }

      if (!clienteEliminado?.length) {
        setMensajeEliminar(
          "La eliminación no fue autorizada o el cliente ya no existe."
        );

        return;
      }

      router.replace("/clientes");
      router.refresh();

    } catch (err) {
      console.error(err);

      setMensajeEliminar(
        "Ocurrió un error al eliminar el cliente."
      );

    } finally {
      setEliminando(false);
    }
  }

  /*
   * PANTALLA DE CARGA
   */

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p style={{ margin: 0 }}>
              Verificando permisos y cargando cliente...
            </p>
          </div>
        </main>
      </>
    );
  }

  /*
   * ACCESO RESTRINGIDO
   */

  if (accesoDenegado) {
    return (
      <>
        <Nav />

        <main className="container">
          <h1>Clientes</h1>

          <div
            className="card"
            style={{
              textAlign: "center",
              padding: "48px 24px",
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 16,
                background: "#f1f5f9",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 20px",
                color: "#64748b",
              }}
            >
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>

            <h2>Acceso restringido</h2>

            <p
              style={{
                color: "#64748b",
                maxWidth: 500,
                margin: "12px auto 24px",
                lineHeight: 1.7,
              }}
            >
              No tenés autorización vigente para
              acceder a esta ficha o el cliente
              no se encuentra disponible.
              Solicitá asistencia al administrador.
            </p>

            <button
              className="btn"
              type="button"
              onClick={() =>
                router.replace("/clientes")
              }
            >
              Volver a clientes
            </button>
          </div>
        </main>
      </>
    );
  }

  /*
   * ERROR DE CARGA
   */

  if (error || !cliente) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <h2>No se pudo cargar el cliente</h2>

            <p style={{ color: "#b91c1c" }}>
              {error ||
                "El cliente no está disponible."}
            </p>

            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <button
                className="btn"
                type="button"
                onClick={() =>
                  window.location.reload()
                }
              >
                Reintentar
              </button>

              <button
                className="btn"
                type="button"
                onClick={() =>
                  router.replace("/clientes")
                }
              >
                Volver
              </button>
            </div>
          </div>
        </main>
      </>
    );
  }

  /*
   * FICHA DEL CLIENTE
   */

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
            gap: 16,
            marginBottom: 20,
            flexWrap: "wrap",
          }}
        >
          <div>
            <h1 style={{ marginBottom: 6 }}>
              {cliente.razon_social ||
                cliente.nombre_fantasia ||
                "Cliente"}
            </h1>

            <p style={{ margin: 0 }}>
              {cliente.activo
                ? "Cliente activo"
                : "Cliente inactivo"}
            </p>
          </div>

          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <button
              className="btn"
              type="button"
              disabled={eliminando}
              onClick={() =>
                router.push("/clientes")
              }
            >
              Volver
            </button>

            {puedeEditar && (
              <button
                className="btn"
                type="button"
                disabled={eliminando}
                onClick={() =>
                  router.push(
                    `/clientes/${cliente.id}/editar`
                  )
                }
              >
                Editar
              </button>
            )}

            {puedeEliminar && (
              <button
                className="btn"
                type="button"
                disabled={eliminando}
                onClick={eliminarCliente}
                style={{
                  backgroundColor: "#b91c1c",
                  color: "#ffffff",
                }}
              >
                {eliminando
                  ? "Eliminando..."
                  : "Eliminar"}
              </button>
            )}
          </div>
        </div>

        {/* INFORMACIÓN DE PERMISOS */}

        {!esGestor && (
          <div
            className="card"
            style={{
              marginBottom: 20,
              background: "#f8fafc",
            }}
          >
            <strong>
              {miRol === "tecnico"
                ? "Acceso técnico autorizado"
                : "Acceso de consulta autorizado"}
            </strong>

            <p
              style={{
                marginBottom: 0,
                color: "#64748b",
                fontSize: 13,
              }}
            >
              {miRol === "tecnico"
                ? "Tu intervención se limita a los establecimientos y registros autorizados. No podés modificar los datos administrativos del cliente."
                : "Tu acceso es de solo lectura y se limita a la información autorizada."}
            </p>
          </div>
        )}

        {/* MENSAJE DE ELIMINACIÓN */}

        {mensajeEliminar && (
          <div
            className="card"
            style={{
              marginBottom: 20,
              border: "1px solid #dc2626",
              backgroundColor: "#fef2f2",
            }}
          >
            <strong style={{ color: "#991b1b" }}>
              No se pudo eliminar
            </strong>

            <p
              style={{
                marginBottom: 0,
                color: "#b91c1c",
              }}
            >
              {mensajeEliminar}
            </p>
          </div>
        )}

        {/* DATOS GENERALES */}

        <div className="card">
          <h2>Datos generales</h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 20,
            }}
          >
            <Dato
              titulo="Razón social"
              valor={cliente.razon_social}
            />

            <Dato
              titulo="Nombre de fantasía"
              valor={cliente.nombre_fantasia}
            />

            <Dato
              titulo="CUIT"
              valor={cliente.cuit}
            />

            <Dato
              titulo="Correo electrónico"
              valor={cliente.email}
            />

            <Dato
              titulo="Teléfono"
              valor={cliente.telefono}
            />

            <Dato
              titulo="Dirección"
              valor={cliente.direccion}
            />

            <Dato
              titulo="Localidad"
              valor={cliente.localidad}
            />

            <Dato
              titulo="Provincia"
              valor={cliente.provincia}
            />
          </div>
        </div>

        {/* OBSERVACIONES */}

        <div
          className="card"
          style={{ marginTop: 20 }}
        >
          <h2>Observaciones</h2>

          <p>
            {cliente.observaciones ||
              "Sin observaciones cargadas."}
          </p>
        </div>

        {/* GESTIÓN DEL CLIENTE */}

        <div
          className="card"
          style={{ marginTop: 20 }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 16,
              flexWrap: "wrap",
              marginBottom: 18,
            }}
          >
            <div>
              <h2
                style={{
                  marginTop: 0,
                  marginBottom: 6,
                }}
              >
                {esGestor
                  ? "Gestión del cliente"
                  : "Módulos autorizados"}
              </h2>

              <p
                style={{
                  margin: 0,
                  color: "#6b7280",
                }}
              >
                {establecimientos.length === 0
                  ? esGestor
                    ? "Este cliente todavía no tiene establecimientos cargados."
                    : "No tenés establecimientos autorizados para este cliente."
                  : establecimientos.length === 1
                    ? `Establecimiento: ${establecimientos[0].nombre}`
                    : `${establecimientos.length} establecimientos ${
                        esGestor
                          ? "cargados"
                          : "autorizados"
                      }`}
              </p>
            </div>

            <div
              style={{
                padding: "8px 14px",
                border: "1px solid #e5e7eb",
                borderRadius: 8,
              }}
            >
              <strong>
                {establecimientos.length}
              </strong>{" "}
              {establecimientos.length === 1
                ? "establecimiento"
                : "establecimientos"}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            {(esGestor ||
              establecimientos.length > 0) && (
              <button
                className="btn"
                type="button"
                onClick={() =>
                  router.push(
                    `/clientes/${cliente.id}/establecimientos`
                  )
                }
              >
                Establecimientos
              </button>
            )}

            <button
              className="btn"
              type="button"
              disabled={
                establecimientos.length === 0
              }
              onClick={() =>
                navegarModulo("visitas")
              }
            >
              Visitas
            </button>

            <button
              className="btn"
              type="button"
              disabled={
                establecimientos.length === 0
              }
              onClick={() =>
                navegarModulo("actividades")
              }
            >
              Actividades
            </button>

            <button
              className="btn"
              type="button"
              disabled={
                establecimientos.length === 0
              }
              onClick={() =>
                navegarModulo("documentacion")
              }
            >
              Documentación
            </button>

            <button
              className="btn"
              type="button"
              disabled={
                establecimientos.length === 0
              }
              onClick={() =>
                navegarModulo("riesgos")
              }
            >
              Riesgos
            </button>
          </div>

          {establecimientos.length > 1 && (
            <p
              style={{
                marginBottom: 0,
                marginTop: 14,
                color: "#6b7280",
                fontSize: 14,
              }}
            >
              Seleccioná el establecimiento para
              acceder a sus módulos operativos.
            </p>
          )}

          {establecimientos.length === 0 &&
            puedeCrearEstablecimiento && (
              <div style={{ marginTop: 16 }}>
                <button
                  className="btn"
                  type="button"
                  onClick={() =>
                    router.push(
                      `/clientes/${cliente.id}/establecimientos/nuevo`
                    )
                  }
                >
                  Crear establecimiento
                </button>
              </div>
            )}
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

      <p style={{ marginTop: 6 }}>
        {valor || "-"}
      </p>
    </div>
  );
}
