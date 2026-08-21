"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Cliente = {
  id: string;
  razon_social: string | null;
  nombre_fantasia: string | null;
};

type Establecimiento = {
  id: string;
  nombre: string;
  direccion: string | null;
  localidad: string | null;
  provincia: string | null;
  actividad: string | null;
  cantidad_trabajadores: number | null;
  superficie_m2: number | null;
  activo: boolean;
};

export default function EstablecimientosPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;

  const [cliente, setCliente] =
    useState<Cliente | null>(null);

  const [establecimientos, setEstablecimientos] =
    useState<Establecimiento[]>([]);

  const [cargando, setCargando] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    async function cargarDatos() {
      setCargando(true);
      setError("");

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
          nombre_fantasia
        `)
        .eq("id", clientId)
        .single();

      if (clienteError) {
        console.error(
          "Error al cargar cliente:",
          clienteError
        );

        setError(
          `No se pudo cargar el cliente: ${clienteError.message}`
        );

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
          nombre,
          direccion,
          localidad,
          provincia,
          actividad,
          cantidad_trabajadores,
          superficie_m2,
          activo
        `)
        .eq("client_id", clientId)
        .order("created_at", {
          ascending: false,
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

    if (clientId) {
      cargarDatos();
    }
  }, [clientId]);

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
              Cargando establecimientos...
            </p>
          </div>
        </main>
      </>
    );
  }

  /*
   * ERROR
   */

  if (error) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <h2
              style={{
                marginTop: 0,
              }}
            >
              No se pudieron cargar los establecimientos
            </h2>

            <p
              style={{
                color: "#dc2626",
              }}
            >
              {error}
            </p>
          </div>

          <button
            className="btn"
            type="button"
            style={{
              marginTop: 20,
            }}
            onClick={() =>
              router.push(
                `/clientes/${clientId}`
              )
            }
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
              Establecimientos
            </h1>

            <p
              style={{
                margin: 0,
                color:
                  "#6b7280",
              }}
            >
              {cliente?.razon_social ||
                cliente?.nombre_fantasia ||
                "Cliente"}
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
              onClick={() =>
                router.push(
                  `/clientes/${clientId}`
                )
              }
            >
              Volver
            </button>

            <Link
              className="btn"
              href={`/clientes/${clientId}/establecimientos/nuevo`}
            >
              Nuevo establecimiento
            </Link>
          </div>
        </div>

        {/* CONTADOR */}

        <div
          className="card"
          style={{
            marginBottom: 20,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent:
                "space-between",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <div>
              <strong>
                Establecimientos registrados
              </strong>

              <p
                style={{
                  margin:
                    "4px 0 0",
                  color:
                    "#6b7280",
                }}
              >
                Gestión de plantas, sucursales y establecimientos del cliente.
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
        </div>

        {/* SIN ESTABLECIMIENTOS */}

        {establecimientos.length === 0 && (
          <div className="card">
            <h2
              style={{
                marginTop: 0,
              }}
            >
              Todavía no hay establecimientos
            </h2>

            <p>
              Este cliente todavía no tiene establecimientos cargados.
            </p>

            <Link
              className="btn"
              href={`/clientes/${clientId}/establecimientos/nuevo`}
            >
              Crear primer establecimiento
            </Link>
          </div>
        )}

        {/* TABLA */}

        {establecimientos.length > 0 && (
          <div
            className="card"
            style={{
              overflowX: "auto",
            }}
          >
            <table
              style={{
                width: "100%",
                minWidth: 1000,
                borderCollapse:
                  "collapse",
              }}
            >
              <thead>
                <tr>
                  <th style={thStyle}>
                    Nombre
                  </th>

                  <th style={thStyle}>
                    Actividad
                  </th>

                  <th style={thStyle}>
                    Dirección
                  </th>

                  <th style={thStyle}>
                    Localidad
                  </th>

                  <th style={thStyle}>
                    Provincia
                  </th>

                  <th style={thStyle}>
                    Trabajadores
                  </th>

                  <th style={thStyle}>
                    Superficie
                  </th>

                  <th style={thStyle}>
                    Estado
                  </th>

                  <th style={thStyle}>
                    Acción
                  </th>
                </tr>
              </thead>

              <tbody>
                {establecimientos.map(
                  (
                    establecimiento
                  ) => (
                    <tr
                      key={
                        establecimiento.id
                      }
                    >
                      <td
                        style={
                          tdStyle
                        }
                      >
                        <strong>
                          {
                            establecimiento.nombre
                          }
                        </strong>
                      </td>

                      <td
                        style={
                          tdStyle
                        }
                      >
                        {establecimiento.actividad ||
                          "-"}
                      </td>

                      <td
                        style={
                          tdStyle
                        }
                      >
                        {establecimiento.direccion ||
                          "-"}
                      </td>

                      <td
                        style={
                          tdStyle
                        }
                      >
                        {establecimiento.localidad ||
                          "-"}
                      </td>

                      <td
                        style={
                          tdStyle
                        }
                      >
                        {establecimiento.provincia ||
                          "-"}
                      </td>

                      <td
                        style={
                          tdStyle
                        }
                      >
                        {establecimiento.cantidad_trabajadores ??
                          "-"}
                      </td>

                      <td
                        style={
                          tdStyle
                        }
                      >
                        {establecimiento.superficie_m2 !==
                        null
                          ? `${establecimiento.superficie_m2} m²`
                          : "-"}
                      </td>

                      <td
                        style={
                          tdStyle
                        }
                      >
                        <strong
                          style={{
                            color:
                              establecimiento.activo
                                ? "#166534"
                                : "#6b7280",
                          }}
                        >
                          {establecimiento.activo
                            ? "Activo"
                            : "Inactivo"}
                        </strong>
                      </td>

                      <td
                        style={
                          tdStyle
                        }
                      >
                        <Link
                          className="btn"
                          href={`/clientes/${clientId}/establecimientos/${establecimiento.id}`}
                        >
                          Ver
                        </Link>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}

const thStyle = {
  textAlign:
    "left" as const,

  padding: "12px",

  borderBottom:
    "1px solid #d1d5db",

  whiteSpace:
    "nowrap" as const,
};

const tdStyle = {
  padding: "12px",

  borderBottom:
    "1px solid #e5e7eb",

  verticalAlign:
    "middle" as const,
};