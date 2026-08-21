"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Establecimiento = {
  id: string;
  nombre: string;
};

type Responsable = {
  id: string;
  nombre: string;
  apellido: string | null;
  role: string;
};

export default function NuevaActividadPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;
  const establecimientoId = params.establecimientoId as string;

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [responsables, setResponsables] = useState<Responsable[]>([]);

  const [titulo, setTitulo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [prioridad, setPrioridad] = useState("media");
  const [responsableId, setResponsableId] = useState("");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaVencimiento, setFechaVencimiento] = useState("");

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function cargarDatos() {
      setCargando(true);
      setError("");

      const supabase = createClient();

      const {
        data: establecimientoData,
        error: establecimientoError,
      } = await supabase
        .from("establishments")
        .select("id, nombre")
        .eq("id", establecimientoId)
        .eq("client_id", clientId)
        .single();

      if (establecimientoError) {
        setError(
          `No se pudo cargar el establecimiento: ${establecimientoError.message}`
        );
        setCargando(false);
        return;
      }

      setEstablecimiento(establecimientoData);

      const {
        data: responsablesData,
        error: responsablesError,
      } = await supabase
        .from("profiles")
        .select("id, nombre, apellido, role")
        .eq("activo", true)
        .order("nombre", { ascending: true });

      if (responsablesError) {
        setError(
          `No se pudieron cargar los responsables: ${responsablesError.message}`
        );
        setCargando(false);
        return;
      }

      setResponsables(responsablesData ?? []);
      setCargando(false);
    }

    if (clientId && establecimientoId) {
      cargarDatos();
    }
  }, [clientId, establecimientoId]);

  async function guardarActividad(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!titulo.trim()) {
      setError("Ingresá el título de la actividad.");
      return;
    }

    setGuardando(true);
    setError("");

    const supabase = createClient();

    const {
      data: authData,
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      setError(
        `No se pudo identificar al usuario: ${authError.message}`
      );
      setGuardando(false);
      return;
    }

    const { error: insertError } = await supabase
      .from("activities")
      .insert({
        client_id: clientId,
        establishment_id: establecimientoId,
        titulo: titulo.trim(),
        descripcion: descripcion.trim() || null,
        estado: "pendiente",
        prioridad: prioridad || null,
        responsable_id: responsableId || null,
        fecha_inicio: fechaInicio || null,
        fecha_vencimiento: fechaVencimiento || null,
        fecha_finalizacion: null,
        created_by: authData.user?.id || null,
      });

    if (insertError) {
      console.error(
        "Error al guardar actividad:",
        insertError
      );

      setError(
        `No se pudo guardar la actividad: ${insertError.message}`
      );

      setGuardando(false);
      return;
    }

    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/actividades`
    );

    router.refresh();
  }

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <div className="card">
            <p>Cargando...</p>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Nav />

      <main className="container">
        <div
          style={{
            marginBottom: 20,
          }}
        >
          <h1 style={{ marginBottom: 6 }}>
            Nueva actividad
          </h1>

          <p style={{ margin: 0 }}>
            {establecimiento?.nombre || "Establecimiento"}
          </p>
        </div>

        <form
          className="card"
          onSubmit={guardarActividad}
        >
          <div style={campoStyle}>
            <label htmlFor="titulo">
              <strong>Título *</strong>
            </label>

            <input
              id="titulo"
              type="text"
              value={titulo}
              onChange={(event) =>
                setTitulo(event.target.value)
              }
              placeholder="Ej.: Capacitación de trabajo en altura"
              required
              style={inputStyle}
            />
          </div>

          <div style={campoStyle}>
            <label htmlFor="descripcion">
              <strong>Descripción</strong>
            </label>

            <textarea
              id="descripcion"
              value={descripcion}
              onChange={(event) =>
                setDescripcion(event.target.value)
              }
              rows={5}
              placeholder="Detalle de la actividad"
              style={{
                ...inputStyle,
                resize: "vertical",
                fontFamily: "inherit",
              }}
            />
          </div>

          <div style={filaStyle}>
            <div style={campoStyle}>
              <label htmlFor="prioridad">
                <strong>Prioridad</strong>
              </label>

              <select
                id="prioridad"
                value={prioridad}
                onChange={(event) =>
                  setPrioridad(event.target.value)
                }
                style={inputStyle}
              >
                <option value="baja">Baja</option>
                <option value="media">Media</option>
                <option value="alta">Alta</option>
                <option value="critica">Crítica</option>
              </select>
            </div>

            <div style={campoStyle}>
              <label htmlFor="responsable">
                <strong>Responsable</strong>
              </label>

              <select
                id="responsable"
                value={responsableId}
                onChange={(event) =>
                  setResponsableId(event.target.value)
                }
                style={inputStyle}
              >
                <option value="">
                  Sin responsable asignado
                </option>

                {responsables.map((responsable) => (
                  <option
                    key={responsable.id}
                    value={responsable.id}
                  >
                    {responsable.nombre}
                    {responsable.apellido
                      ? ` ${responsable.apellido}`
                      : ""}
                    {responsable.role
                      ? ` (${responsable.role})`
                      : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={filaStyle}>
            <div style={campoStyle}>
              <label htmlFor="fechaInicio">
                <strong>Fecha de inicio</strong>
              </label>

              <input
                id="fechaInicio"
                type="date"
                value={fechaInicio}
                onChange={(event) =>
                  setFechaInicio(event.target.value)
                }
                style={inputStyle}
              />
            </div>

            <div style={campoStyle}>
              <label htmlFor="fechaVencimiento">
                <strong>Fecha de vencimiento</strong>
              </label>

              <input
                id="fechaVencimiento"
                type="date"
                value={fechaVencimiento}
                onChange={(event) =>
                  setFechaVencimiento(event.target.value)
                }
                style={inputStyle}
              />
            </div>
          </div>

          {error && (
            <div
              style={{
                marginBottom: 20,
                padding: 12,
                border: "1px solid #dc2626",
                borderRadius: 8,
              }}
            >
              <p
                style={{
                  margin: 0,
                  color: "#dc2626",
                }}
              >
                {error}
              </p>
            </div>
          )}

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
              disabled={guardando}
              onClick={() =>
                router.push(
                  `/clientes/${clientId}/establecimientos/${establecimientoId}/actividades`
                )
              }
            >
              Cancelar
            </button>

            <button
              className="btn"
              type="submit"
              disabled={guardando}
            >
              {guardando
                ? "Guardando..."
                : "Guardar actividad"}
            </button>
          </div>
        </form>
      </main>
    </>
  );
}

const filaStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(240px, 1fr))",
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
  padding: "10px 12px",
  border: "1px solid #ccc",
  borderRadius: 8,
  fontSize: 16,
  backgroundColor: "#fff",
};