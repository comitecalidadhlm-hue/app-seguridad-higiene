"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Cliente = {
  id: string;
  razon_social: string | null;
  nombre_fantasia: string | null;
  cuit: string | null;
  email: string | null;
  telefono: string | null;
  localidad: string | null;
  provincia: string | null;
};

export default function ClientesPage() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function cargarClientes() {
      setCargando(true);
      setError("");

      const supabase = createClient();

      const { data, error } = await supabase
        .from("clients")
        .select(
          "id, razon_social, nombre_fantasia, cuit, email, telefono, localidad, provincia"
        )
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error al cargar clientes:", error);

        setError(error.message);
        setCargando(false);
        return;
      }

      setClientes(data ?? []);
      setCargando(false);
    }

    cargarClientes();
  }, []);

  /*
   * FILTRO DE BÚSQUEDA
   */

  const clientesFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();

    if (!texto) {
      return clientes;
    }

    return clientes.filter((cliente) => {
      const campos = [
        cliente.razon_social,
        cliente.nombre_fantasia,
        cliente.cuit,
        cliente.email,
        cliente.telefono,
        cliente.localidad,
        cliente.provincia,
      ];

      return campos.some((campo) =>
        (campo ?? "").toLowerCase().includes(texto)
      );
    });
  }, [clientes, busqueda]);

  return (
    <>
      <Nav />

      <main className="container">
        {/* ENCABEZADO */}

        <div style={headerStyle}>
          <div>
            <h1 style={{ marginBottom: 6 }}>Clientes</h1>

            <p
              style={{
                margin: 0,
                color: "#6b7280",
              }}
            >
              Gestión de clientes y establecimientos
            </p>
          </div>

          <Link className="btn" href="/clientes/nuevo">
            Nuevo cliente
          </Link>
        </div>

        {/* CARGANDO */}

        {cargando && (
          <div className="card">
            <p style={{ margin: 0 }}>Cargando clientes...</p>
          </div>
        )}

        {/* ERROR */}

        {!cargando && error && (
          <div
            className="card"
            style={{
              border: "1px solid #dc2626",
            }}
          >
            <p
              style={{
                color: "#b91c1c",
                margin: 0,
              }}
            >
              Error al cargar clientes: {error}
            </p>
          </div>
        )}

        {/* SIN CLIENTES */}

        {!cargando && !error && clientes.length === 0 && (
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Todavía no hay clientes</h2>

            <p>
              Creá el primer cliente para comenzar a registrar
              establecimientos, visitas, actividades, documentación y
              riesgos.
            </p>

            <Link className="btn" href="/clientes/nuevo">
              Crear primer cliente
            </Link>
          </div>
        )}

        {/* LISTADO */}

        {!cargando && !error && clientes.length > 0 && (
          <>
            {/* BUSCADOR Y CONTADOR */}

            <div
              className="card"
              style={{
                marginBottom: 16,
              }}
            >
              <div style={searchHeaderStyle}>
                <div style={{ flex: 1 }}>
                  <label
                    htmlFor="buscar-cliente"
                    style={{
                      display: "block",
                      fontWeight: 600,
                      marginBottom: 8,
                    }}
                  >
                    Buscar cliente
                  </label>

                  <input
                    id="buscar-cliente"
                    type="text"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Razón social, CUIT, localidad, provincia..."
                    style={inputStyle}
                  />
                </div>

                <div style={contadorStyle}>
                  <span
                    style={{
                      fontSize: 13,
                      color: "#6b7280",
                    }}
                  >
                    Total
                  </span>

                  <strong
                    style={{
                      fontSize: 28,
                      lineHeight: 1,
                    }}
                  >
                    {clientes.length}
                  </strong>

                  <span
                    style={{
                      fontSize: 13,
                      color: "#6b7280",
                    }}
                  >
                    {clientes.length === 1 ? "cliente" : "clientes"}
                  </span>
                </div>
              </div>
            </div>

            {/* TABLA */}

            <div
              className="card"
              style={{
                overflowX: "auto",
              }}
            >
              {clientesFiltrados.length === 0 ? (
                <div
                  style={{
                    padding: "10px 0",
                  }}
                >
                  <strong>No se encontraron clientes.</strong>

                  <p
                    style={{
                      marginBottom: 0,
                      color: "#6b7280",
                    }}
                  >
                    Probá con otro nombre, CUIT, localidad o provincia.
                  </p>
                </div>
              ) : (
                <>
                  {busqueda && (
                    <p
                      style={{
                        marginTop: 0,
                        marginBottom: 16,
                        color: "#6b7280",
                        fontSize: 14,
                      }}
                    >
                      {clientesFiltrados.length}{" "}
                      {clientesFiltrados.length === 1
                        ? "resultado encontrado"
                        : "resultados encontrados"}
                    </p>
                  )}

                  <table style={tableStyle}>
                    <thead>
                      <tr>
                        <th style={thStyle}>Razón social</th>
                        <th style={thStyle}>CUIT</th>
                        <th style={thStyle}>Correo</th>
                        <th style={thStyle}>Teléfono</th>
                        <th style={thStyle}>Localidad</th>
                        <th style={thStyle}>Provincia</th>
                        <th style={thStyle}>Acción</th>
                      </tr>
                    </thead>

                    <tbody>
                      {clientesFiltrados.map((cliente) => {
                        const nombre =
                          cliente.razon_social ||
                          cliente.nombre_fantasia ||
                          "Sin nombre";

                        return (
                          <tr key={cliente.id}>
                            <td style={tdStyle}>
                              <strong>{nombre}</strong>

                              {cliente.nombre_fantasia &&
                                cliente.razon_social &&
                                cliente.nombre_fantasia !==
                                  cliente.razon_social && (
                                  <div
                                    style={{
                                      fontSize: 13,
                                      color: "#6b7280",
                                      marginTop: 3,
                                    }}
                                  >
                                    {cliente.nombre_fantasia}
                                  </div>
                                )}
                            </td>

                            <td style={tdStyle}>
                              {cliente.cuit || "-"}
                            </td>

                            <td style={tdStyle}>
                              {cliente.email || "-"}
                            </td>

                            <td style={tdStyle}>
                              {cliente.telefono || "-"}
                            </td>

                            <td style={tdStyle}>
                              {cliente.localidad || "-"}
                            </td>

                            <td style={tdStyle}>
                              {cliente.provincia || "-"}
                            </td>

                            <td style={tdStyle}>
                              <Link
                                className="btn"
                                href={`/clientes/${cliente.id}`}
                              >
                                Ver
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </>
              )}
            </div>
          </>
        )}
      </main>

      <style jsx global>{`
        .clientes-table-row:hover {
          background: #f9fafb;
        }

        @media (max-width: 700px) {
          .clientes-header {
            flex-direction: column;
            align-items: stretch !important;
          }
        }
      `}</style>
    </>
  );
}

/*
 * ESTILOS
 */

const headerStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 20,
  marginBottom: 24,
};

const searchHeaderStyle = {
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "space-between",
  gap: 24,
  flexWrap: "wrap" as const,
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

const contadorStyle = {
  minWidth: 100,
  display: "flex",
  flexDirection: "column" as const,
  alignItems: "center",
  justifyContent: "center",
  padding: "8px 16px",
};

const tableStyle = {
  width: "100%",
  minWidth: 900,
  borderCollapse: "collapse" as const,
};

const thStyle = {
  textAlign: "left" as const,
  padding: "12px",
  borderBottom: "1px solid #d1d5db",
  whiteSpace: "nowrap" as const,
  fontSize: 14,
};

const tdStyle = {
  padding: "12px",
  borderBottom: "1px solid #e5e7eb",
  verticalAlign: "middle" as const,
};