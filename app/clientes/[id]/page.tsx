"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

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

  const [cliente, setCliente] =
    useState<Cliente | null>(null);

  const [establecimientos, setEstablecimientos] =
    useState<Establecimiento[]>([]);

  const [cargando, setCargando] =
    useState(true);

  const [eliminando, setEliminando] =
    useState(false);

  const [error, setError] =
    useState("");

  const [mensajeEliminar, setMensajeEliminar] =
    useState("");

  /*
   * CARGAR CLIENTE Y ESTABLECIMIENTOS
   */

  useEffect(() => {
    async function cargarDatos() {
      setCargando(true);
      setError("");
      setMensajeEliminar("");

      const supabase = createClient();

      /*
       * CLIENTE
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
        .single();

      if (clienteError) {
        console.error(
          "Error al cargar cliente:",
          clienteError
        );

        setError(clienteError.message);
        setCargando(false);
        return;
      }

      setCliente(clienteData);

      /*
       * ESTABLECIMIENTOS
       */

      const {
        data: establecimientosData,
        error: establecimientosError,
      } = await supabase
        .from("establishments")
        .select(`
          id,
          nombre
        `)
        .eq("client_id", id)
        .order("nombre", {
          ascending: true,
        });

      if (establecimientosError) {
        console.error(
          "Error al cargar establecimientos:",
          establecimientosError
        );

        setError(
          `No se pudieron cargar los establecimientos: ${establecimientosError.message}`
        );

        setCargando(false);
        return;
      }

      setEstablecimientos(
        establecimientosData ?? []
      );

      setCargando(false);
    }

    if (id) {
      cargarDatos();
    }
  }, [id]);

  /*
   * NAVEGACIÓN A MÓDULOS
   *
   * Si existe un único establecimiento,
   * entra directamente.
   *
   * Si hay más de uno,
   * primero muestra el listado.
   */

  function navegarModulo(
    modulo: ModuloEstablecimiento
  ) {
    if (!cliente) {
      return;
    }

    if (establecimientos.length === 0) {
      router.push(
        `/clientes/${cliente.id}/establecimientos`
      );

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
   * ELIMINAR CLIENTE
   */

  async function eliminarCliente() {
    if (!cliente || eliminando) {
      return;
    }

    setMensajeEliminar("");
    setError("");

    const supabase = createClient();

    /*
     * VERIFICAR ESTABLECIMIENTOS ASOCIADOS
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
      .eq(
        "client_id",
        cliente.id
      );

    if (errorEstablecimientos) {
      console.error(
        "Error al verificar establecimientos:",
        errorEstablecimientos
      );

      setMensajeEliminar(
        `No se pudo verificar si el cliente tiene establecimientos: ${errorEstablecimientos.message}`
      );

      return;
    }

    /*
     * NO ELIMINAR SI TIENE ESTABLECIMIENTOS
     */

    if (
      (cantidadEstablecimientos ?? 0) > 0
    ) {
      setMensajeEliminar(
        `No se puede eliminar este cliente porque tiene ${cantidadEstablecimientos} ${
          cantidadEstablecimientos === 1
            ? "establecimiento asociado"
            : "establecimientos asociados"
        }. Primero deben eliminarse o reasignarse esos establecimientos.`
      );

      return;
    }

    /*
     * CONFIRMACIÓN
     */

    const nombreCliente =
      cliente.razon_social ||
      cliente.nombre_fantasia ||
      "este cliente";

    const confirmar =
      window.confirm(
        `¿Seguro que querés eliminar "${nombreCliente}"?\n\nEsta acción no se puede deshacer.`
      );

    if (!confirmar) {
      return;
    }

    setEliminando(true);

    /*
     * DELETE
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
      console.error(
        "Error al eliminar cliente:",
        errorEliminar
      );

      setMensajeEliminar(
        `No se pudo eliminar el cliente: ${errorEliminar.message}`
      );

      setEliminando(false);
      return;
    }

    if (
      !clienteEliminado ||
      clienteEliminado.length === 0
    ) {
      setMensajeEliminar(
        "Supabase no eliminó el cliente."
      );

      setEliminando(false);
      return;
    }

    router.push("/clientes");
    router.refresh();
  }

  /*
   * CARGANDO
   */

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p style={{ margin: 0 }}>
              Cargando cliente...
            </p>
          </div>
        </main>
      </>
    );
  }

  /*
   * ERROR
   */

  if (
    error &&
    !cliente
  ) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p
              style={{
                color: "#dc2626",
                margin: 0,
              }}
            >
              Error al cargar el cliente:{" "}
              {error}
            </p>
          </div>

          <button
            className="btn"
            type="button"
            onClick={() =>
              router.push("/clientes")
            }
            style={{
              marginTop: 20,
            }}
          >
            Volver
          </button>
        </main>
      </>
    );
  }

  /*
   * CLIENTE NO ENCONTRADO
   */

  if (!cliente) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p style={{ margin: 0 }}>
              No se encontró el cliente.
            </p>
          </div>

          <button
            className="btn"
            type="button"
            onClick={() =>
              router.push("/clientes")
            }
            style={{
              marginTop: 20,
            }}
          >
            Volver
          </button>
        </main>
      </>
    );
  }

  return (
    <>
      <Nav />

      <main className="container">
        {/* ENCABEZADO */}

        <div
          style={{
            display: "flex",
            justifyContent:
              "space-between",
            alignItems:
              "flex-start",
            gap: 16,
            marginBottom: 20,
            flexWrap: "wrap",
          }}
        >
          <div>
            <h1
              style={{
                marginBottom: 6,
              }}
            >
              {cliente.razon_social ||
                cliente.nombre_fantasia ||
                "Cliente"}
            </h1>

            <p
              style={{
                margin: 0,
              }}
            >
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

            <button
              className="btn"
              type="button"
              disabled={eliminando}
              onClick={
                eliminarCliente
              }
              style={{
                backgroundColor:
                  "#b91c1c",
              }}
            >
              {eliminando
                ? "Eliminando..."
                : "Eliminar"}
            </button>
          </div>
        </div>

        {/* MENSAJE ELIMINACIÓN */}

        {mensajeEliminar && (
          <div
            className="card"
            style={{
              marginBottom: 20,
              border:
                "1px solid #dc2626",
              backgroundColor:
                "#fef2f2",
            }}
          >
            <strong
              style={{
                color:
                  "#991b1b",
              }}
            >
              No se pudo eliminar
            </strong>

            <p
              style={{
                marginBottom: 0,
                color:
                  "#b91c1c",
              }}
            >
              {mensajeEliminar}
            </p>
          </div>
        )}

        {/* DATOS GENERALES */}

        <div className="card">
          <h2>
            Datos generales
          </h2>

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
              valor={
                cliente.razon_social
              }
            />

            <Dato
              titulo="Nombre de fantasía"
              valor={
                cliente.nombre_fantasia
              }
            />

            <Dato
              titulo="CUIT"
              valor={
                cliente.cuit
              }
            />

            <Dato
              titulo="Correo electrónico"
              valor={
                cliente.email
              }
            />

            <Dato
              titulo="Teléfono"
              valor={
                cliente.telefono
              }
            />

            <Dato
              titulo="Dirección"
              valor={
                cliente.direccion
              }
            />

            <Dato
              titulo="Localidad"
              valor={
                cliente.localidad
              }
            />

            <Dato
              titulo="Provincia"
              valor={
                cliente.provincia
              }
            />
          </div>
        </div>

        {/* OBSERVACIONES */}

        <div
          className="card"
          style={{
            marginTop: 20,
          }}
        >
          <h2>
            Observaciones
          </h2>

          <p>
            {cliente.observaciones ||
              "Sin observaciones cargadas."}
          </p>
        </div>

        {/* GESTIÓN DEL CLIENTE */}

        <div
          className="card"
          style={{
            marginTop: 20,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent:
                "space-between",
              alignItems:
                "flex-start",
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
                Gestión del cliente
              </h2>

              <p
                style={{
                  margin: 0,
                  color:
                    "#6b7280",
                }}
              >
                {establecimientos.length ===
                0
                  ? "Este cliente todavía no tiene establecimientos cargados."
                  : establecimientos.length ===
                      1
                    ? `Establecimiento: ${establecimientos[0].nombre}`
                    : `${establecimientos.length} establecimientos cargados`}
              </p>
            </div>

            <div
              style={{
                padding:
                  "8px 14px",
                border:
                  "1px solid #e5e7eb",
                borderRadius: 8,
              }}
            >
              <strong>
                {
                  establecimientos.length
                }
              </strong>{" "}
              {establecimientos.length ===
              1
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
            {/* ESTABLECIMIENTOS */}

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

            {/* VISITAS */}

            <button
              className="btn"
              type="button"
              disabled={
                establecimientos.length ===
                0
              }
              onClick={() =>
                navegarModulo(
                  "visitas"
                )
              }
            >
              Visitas
            </button>

            {/* ACTIVIDADES */}

            <button
              className="btn"
              type="button"
              disabled={
                establecimientos.length ===
                0
              }
              onClick={() =>
                navegarModulo(
                  "actividades"
                )
              }
            >
              Actividades
            </button>

            {/* DOCUMENTACIÓN */}

            <button
              className="btn"
              type="button"
              disabled={
                establecimientos.length ===
                0
              }
              onClick={() =>
                navegarModulo(
                  "documentacion"
                )
              }
            >
              Documentación
            </button>

            {/* RIESGOS */}

            <button
              className="btn"
              type="button"
              disabled={
                establecimientos.length ===
                0
              }
              onClick={() =>
                navegarModulo(
                  "riesgos"
                )
              }
            >
              Riesgos
            </button>
          </div>

          {establecimientos.length >
            1 && (
            <p
              style={{
                marginBottom: 0,
                marginTop: 14,
                color:
                  "#6b7280",
                fontSize: 14,
              }}
            >
              Este cliente tiene varios establecimientos. Primero se deberá seleccionar uno.
            </p>
          )}

          {establecimientos.length ===
            0 && (
            <div
              style={{
                marginTop: 16,
              }}
            >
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
      <strong>
        {titulo}
      </strong>

      <p
        style={{
          marginTop: 6,
        }}
      >
        {valor || "-"}
      </p>
    </div>
  );
}