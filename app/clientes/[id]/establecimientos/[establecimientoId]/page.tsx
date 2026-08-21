"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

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

export default function EstablecimientoPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;
  const establecimientoId =
    params.establecimientoId as string;

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [cargando, setCargando] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    async function cargarEstablecimiento() {
      setCargando(true);
      setError("");

      const supabase = createClient();

      const {
        data,
        error,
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
        .single();

      if (error) {
        console.error(
          "Error al cargar establecimiento:",
          error
        );

        setError(
          `No se pudo cargar el establecimiento: ${error.message}`
        );

        setCargando(false);
        return;
      }

      setEstablecimiento(data);
      setCargando(false);
    }

    if (
      clientId &&
      establecimientoId
    ) {
      cargarEstablecimiento();
    }
  }, [
    clientId,
    establecimientoId,
  ]);

  function volver() {
    router.push(
      `/clientes/${clientId}/establecimientos`
    );
  }

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p>
              Cargando establecimiento...
            </p>
          </div>
        </main>
      </>
    );
  }

  if (!establecimiento) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p
              style={{
                color: "#dc2626",
              }}
            >
              {error ||
                "No se encontró el establecimiento."}
            </p>
          </div>

          <button
            type="button"
            className="btn"
            onClick={volver}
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
            <h1
              style={{
                marginBottom: 6,
              }}
            >
              {establecimiento.nombre}
            </h1>

            <p
              style={{
                margin: 0,
              }}
            >
              {establecimiento.activo
                ? "Establecimiento activo"
                : "Establecimiento inactivo"}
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
              type="button"
              className="btn"
              onClick={volver}
            >
              Volver
            </button>

            <Link
              className="btn"
              href={`${baseUrl}/editar`}
            >
              Editar
            </Link>
          </div>
        </div>

        {/* DATOS DEL ESTABLECIMIENTO */}

        <div
          className="card"
          style={{
            marginBottom: 20,
          }}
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
              valor={
                establecimiento.nombre
              }
            />

            <Dato
              titulo="Actividad"
              valor={
                establecimiento.actividad
              }
            />

            <Dato
              titulo="Dirección"
              valor={
                establecimiento.direccion
              }
            />

            <Dato
              titulo="Localidad"
              valor={
                establecimiento.localidad
              }
            />

            <Dato
              titulo="Provincia"
              valor={
                establecimiento.provincia
              }
            />

            <Dato
              titulo="Cantidad de trabajadores"
              valor={
                establecimiento
                  .cantidad_trabajadores !==
                null
                  ? String(
                      establecimiento
                        .cantidad_trabajadores
                    )
                  : null
              }
            />

            <Dato
              titulo="Superficie"
              valor={
                establecimiento
                  .superficie_m2 !==
                null
                  ? `${establecimiento.superficie_m2} m²`
                  : null
              }
            />
          </div>
        </div>

        {/* OBSERVACIONES */}

        <div
          className="card"
          style={{
            marginBottom: 20,
          }}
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
              marginBottom: 20,
            }}
          >
            Gestión del establecimiento
          </h2>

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
      <strong>
        {titulo}
      </strong>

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