"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Establecimiento = {
  id: string;
  nombre: string;
};

type Tecnico = {
  id: string;
  nombre: string;
  apellido: string | null;
};

export default function NuevaVisitaPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;
  const establecimientoId = params.establecimientoId as string;

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [tecnicos, setTecnicos] = useState<Tecnico[]>([]);
  const [tecnicoId, setTecnicoId] = useState("");

  const [fechaProgramada, setFechaProgramada] = useState("");
  const [motivo, setMotivo] = useState("");
  const [observaciones, setObservaciones] = useState("");

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function cargarDatos() {
      setCargando(true);
      setError("");

      const supabase = createClient();

      // Cargar establecimiento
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
        console.error(
          "Error al cargar establecimiento:",
          establecimientoError
        );

        setError(
          `Error al cargar el establecimiento: ${establecimientoError.message}`
        );

        setCargando(false);
        return;
      }

      setEstablecimiento(establecimientoData);

      // Cargar técnicos activos
      const {
        data: tecnicosData,
        error: tecnicosError,
      } = await supabase
        .from("profiles")
        .select("id, nombre, apellido")
        .eq("role", "tecnico")
        .eq("activo", true)
        .order("nombre", { ascending: true });

      if (tecnicosError) {
        console.error(
          "Error al cargar técnicos:",
          tecnicosError
        );

        setError(
          `Error al cargar los técnicos: ${tecnicosError.message}`
        );

        setCargando(false);
        return;
      }

      const listaTecnicos = (tecnicosData || []) as Tecnico[];

      setTecnicos(listaTecnicos);

      // Si solamente existe un técnico, lo seleccionamos automáticamente.
      if (listaTecnicos.length === 1) {
        setTecnicoId(listaTecnicos[0].id);
      }

      setCargando(false);
    }

    if (clientId && establecimientoId) {
      cargarDatos();
    }
  }, [clientId, establecimientoId]);

  async function guardarVisita(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!fechaProgramada) {
      setError("Ingresá la fecha programada de la visita.");
      return;
    }

    if (!tecnicoId) {
      setError("Seleccioná el técnico responsable.");
      return;
    }

    if (!motivo.trim()) {
      setError("Ingresá el motivo de la visita.");
      return;
    }

    setGuardando(true);
    setError("");

    const supabase = createClient();

    const { error: insertError } = await supabase
      .from("visits")
      .insert({
        client_id: clientId,
        establishment_id: establecimientoId,

        // IMPORTANTE:
        // visits.tecnico_id referencia profiles.id
        tecnico_id: tecnicoId,

        fecha_programada: new Date(
          fechaProgramada
        ).toISOString(),

        motivo: motivo.trim(),

        observaciones:
          observaciones.trim() || null,

        cerrada: false,
      });

    if (insertError) {
      console.error(
        "Error al guardar visita:",
        insertError
      );

      setError(
        `No se pudo guardar la visita: ${insertError.message}`
      );

      setGuardando(false);
      return;
    }

    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/visitas`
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
          <h1
            style={{
              marginBottom: 6,
            }}
          >
            Nueva visita
          </h1>

          <p
            style={{
              margin: 0,
            }}
          >
            {establecimiento?.nombre ||
              "Establecimiento"}
          </p>
        </div>

        <form
          className="card"
          onSubmit={guardarVisita}
        >
          {/* FECHA */}

          <div style={campoStyle}>
            <label htmlFor="fechaProgramada">
              <strong>Fecha programada *</strong>
            </label>

            <input
              id="fechaProgramada"
              type="datetime-local"
              value={fechaProgramada}
              onChange={(event) =>
                setFechaProgramada(
                  event.target.value
                )
              }
              required
              style={inputStyle}
            />
          </div>

          {/* TÉCNICO */}

          <div style={campoStyle}>
            <label htmlFor="tecnico">
              <strong>
                Técnico responsable *
              </strong>
            </label>

            <select
              id="tecnico"
              value={tecnicoId}
              onChange={(event) =>
                setTecnicoId(event.target.value)
              }
              required
              style={inputStyle}
            >
              <option value="">
                Seleccionar técnico
              </option>

              {tecnicos.map((tecnico) => (
                <option
                  key={tecnico.id}
                  value={tecnico.id}
                >
                  {tecnico.nombre}
                  {tecnico.apellido
                    ? ` ${tecnico.apellido}`
                    : ""}
                </option>
              ))}
            </select>

            {tecnicos.length === 0 && (
              <p
                style={{
                  margin: 0,
                  color: "#dc2626",
                  fontSize: 14,
                }}
              >
                No hay técnicos activos cargados.
              </p>
            )}
          </div>

          {/* MOTIVO */}

          <div style={campoStyle}>
            <label htmlFor="motivo">
              <strong>Motivo *</strong>
            </label>

            <input
              id="motivo"
              type="text"
              value={motivo}
              onChange={(event) =>
                setMotivo(event.target.value)
              }
              placeholder="Ej.: Visita de relevamiento"
              required
              style={inputStyle}
            />
          </div>

          {/* OBSERVACIONES */}

          <div style={campoStyle}>
            <label htmlFor="observaciones">
              <strong>Observaciones</strong>
            </label>

            <textarea
              id="observaciones"
              value={observaciones}
              onChange={(event) =>
                setObservaciones(
                  event.target.value
                )
              }
              placeholder="Observaciones iniciales de la visita"
              rows={5}
              style={{
                ...inputStyle,
                resize: "vertical",
                fontFamily: "inherit",
              }}
            />
          </div>

          {/* ERROR */}

          {error && (
            <div
              style={{
                marginBottom: 20,
                padding: 12,
                border:
                  "1px solid #dc2626",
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

          {/* BOTONES */}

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
                  `/clientes/${clientId}/establecimientos/${establecimientoId}/visitas`
                )
              }
            >
              Cancelar
            </button>

            <button
              className="btn"
              type="submit"
              disabled={
                guardando ||
                tecnicos.length === 0
              }
            >
              {guardando
                ? "Guardando..."
                : "Guardar visita"}
            </button>
          </div>
        </form>
      </main>
    </>
  );
}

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