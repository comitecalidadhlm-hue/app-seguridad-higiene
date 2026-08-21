"use client";

import {
  FormEvent,
  useEffect,
  useMemo,
  useState,
} from "react";

import { useParams, useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Establecimiento = {
  id: string;
  nombre: string;
};

type EstadoRiesgo =
  | "abierto"
  | "en_tratamiento"
  | "controlado"
  | "cerrado";

export default function NuevoRiesgoPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;
  const establecimientoId =
    params.establecimientoId as string;

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [titulo, setTitulo] = useState("");
  const [sector, setSector] = useState("");
  const [descripcion, setDescripcion] = useState("");

  const [probabilidad, setProbabilidad] =
    useState<number>(1);

  const [consecuencia, setConsecuencia] =
    useState<number>(1);

  const [
    medidasPreventivas,
    setMedidasPreventivas,
  ] = useState("");

  const [estado, setEstado] =
    useState<EstadoRiesgo>("abierto");

  const [observaciones, setObservaciones] =
    useState("");

  const [cargando, setCargando] =
    useState(true);

  const [guardando, setGuardando] =
    useState(false);

  const [error, setError] =
    useState("");

  const nivelRiesgo = useMemo(() => {
    return probabilidad * consecuencia;
  }, [probabilidad, consecuencia]);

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
        .select("id, nombre")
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

  function mostrarNivel(
    valor: number
  ) {
    if (valor >= 16) {
      return "Crítico";
    }

    if (valor >= 10) {
      return "Alto";
    }

    if (valor >= 5) {
      return "Medio";
    }

    return "Bajo";
  }

  function estiloNivel(
    valor: number
  ) {
    if (valor >= 16) {
      return {
        color: "#991b1b",
        fontWeight: 700,
      };
    }

    if (valor >= 10) {
      return {
        color: "#c2410c",
        fontWeight: 700,
      };
    }

    if (valor >= 5) {
      return {
        color: "#a16207",
        fontWeight: 700,
      };
    }

    return {
      color: "#166534",
      fontWeight: 700,
    };
  }

  async function guardarRiesgo(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!titulo.trim()) {
      setError(
        "Ingresá el nombre del riesgo."
      );
      return;
    }

    if (
      probabilidad < 1 ||
      probabilidad > 5
    ) {
      setError(
        "La probabilidad debe estar entre 1 y 5."
      );
      return;
    }

    if (
      consecuencia < 1 ||
      consecuencia > 5
    ) {
      setError(
        "La consecuencia debe estar entre 1 y 5."
      );
      return;
    }

    setGuardando(true);
    setError("");

    const supabase =
      createClient();

    const {
      error: insertError,
    } = await supabase
      .from("risks")
      .insert({
        client_id:
          clientId,

        establishment_id:
          establecimientoId,

        titulo:
          titulo.trim(),

        sector:
          sector.trim() ||
          null,

        descripcion:
          descripcion.trim() ||
          null,

        probabilidad,

        consecuencia,

        medidas_preventivas:
          medidasPreventivas.trim() ||
          null,

        estado,

        observaciones:
          observaciones.trim() ||
          null,
      });

    if (insertError) {
      console.error(
        "Error al guardar riesgo:",
        insertError
      );

      setError(
        `No se pudo guardar el riesgo: ${insertError.message}`
      );

      setGuardando(false);
      return;
    }

    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/riesgos`
    );

    router.refresh();
  }

  function cancelar() {
    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}/riesgos`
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
            Nuevo riesgo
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
          onSubmit={guardarRiesgo}
        >
          <div style={campoStyle}>
            <label htmlFor="titulo">
              <strong>
                Riesgo *
              </strong>
            </label>

            <input
              id="titulo"
              type="text"
              value={titulo}
              onChange={(event) =>
                setTitulo(
                  event.target.value
                )
              }
              placeholder="Ej.: Caída de altura"
              required
              style={inputStyle}
            />
          </div>

          <div style={campoStyle}>
            <label htmlFor="sector">
              <strong>
                Sector
              </strong>
            </label>

            <input
              id="sector"
              type="text"
              value={sector}
              onChange={(event) =>
                setSector(
                  event.target.value
                )
              }
              placeholder="Ej.: Mantenimiento"
              style={inputStyle}
            />
          </div>

          <div style={campoStyle}>
            <label htmlFor="descripcion">
              <strong>
                Descripción
              </strong>
            </label>

            <textarea
              id="descripcion"
              value={descripcion}
              onChange={(event) =>
                setDescripcion(
                  event.target.value
                )
              }
              rows={4}
              placeholder="Descripción del peligro o situación detectada"
              style={{
                ...inputStyle,
                resize: "vertical",
                fontFamily: "inherit",
              }}
            />
          </div>

          <div style={filaStyle}>
            <div style={campoStyle}>
              <label htmlFor="probabilidad">
                <strong>
                  Probabilidad *
                </strong>
              </label>

              <select
                id="probabilidad"
                value={probabilidad}
                onChange={(event) =>
                  setProbabilidad(
                    Number(
                      event.target.value
                    )
                  )
                }
                style={inputStyle}
              >
                <option value={1}>
                  1 - Muy baja
                </option>

                <option value={2}>
                  2 - Baja
                </option>

                <option value={3}>
                  3 - Media
                </option>

                <option value={4}>
                  4 - Alta
                </option>

                <option value={5}>
                  5 - Muy alta
                </option>
              </select>
            </div>

            <div style={campoStyle}>
              <label htmlFor="consecuencia">
                <strong>
                  Consecuencia *
                </strong>
              </label>

              <select
                id="consecuencia"
                value={consecuencia}
                onChange={(event) =>
                  setConsecuencia(
                    Number(
                      event.target.value
                    )
                  )
                }
                style={inputStyle}
              >
                <option value={1}>
                  1 - Leve
                </option>

                <option value={2}>
                  2 - Menor
                </option>

                <option value={3}>
                  3 - Moderada
                </option>

                <option value={4}>
                  4 - Grave
                </option>

                <option value={5}>
                  5 - Muy grave
                </option>
              </select>
            </div>
          </div>

          <div
            style={{
              marginBottom: 20,
              padding: 16,
              border:
                "1px solid #d1d5db",
              borderRadius: 8,
            }}
          >
            <strong>
              Nivel de riesgo
            </strong>

            <p
              style={{
                marginTop: 8,
                marginBottom: 0,
                fontSize: 18,
                ...estiloNivel(
                  nivelRiesgo
                ),
              }}
            >
              {mostrarNivel(
                nivelRiesgo
              )}{" "}
              ({nivelRiesgo})
            </p>

            <p
              style={{
                marginTop: 6,
                marginBottom: 0,
                fontSize: 14,
              }}
            >
              Probabilidad × Consecuencia
            </p>
          </div>

          <div style={campoStyle}>
            <label htmlFor="medidasPreventivas">
              <strong>
                Medidas preventivas
              </strong>
            </label>

            <textarea
              id="medidasPreventivas"
              value={medidasPreventivas}
              onChange={(event) =>
                setMedidasPreventivas(
                  event.target.value
                )
              }
              rows={4}
              placeholder="Medidas existentes o acciones recomendadas"
              style={{
                ...inputStyle,
                resize: "vertical",
                fontFamily: "inherit",
              }}
            />
          </div>

          <div style={campoStyle}>
            <label htmlFor="estado">
              <strong>
                Estado *
              </strong>
            </label>

            <select
              id="estado"
              value={estado}
              onChange={(event) =>
                setEstado(
                  event.target
                    .value as EstadoRiesgo
                )
              }
              style={inputStyle}
            >
              <option value="abierto">
                Abierto
              </option>

              <option value="en_tratamiento">
                En tratamiento
              </option>

              <option value="controlado">
                Controlado
              </option>

              <option value="cerrado">
                Cerrado
              </option>
            </select>
          </div>

          <div style={campoStyle}>
            <label htmlFor="observaciones">
              <strong>
                Observaciones
              </strong>
            </label>

            <textarea
              id="observaciones"
              value={observaciones}
              onChange={(event) =>
                setObservaciones(
                  event.target.value
                )
              }
              rows={4}
              placeholder="Observaciones adicionales"
              style={{
                ...inputStyle,
                resize: "vertical",
                fontFamily: "inherit",
              }}
            />
          </div>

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
                  color:
                    "#dc2626",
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
              disabled={
                guardando
              }
              onClick={cancelar}
            >
              Cancelar
            </button>

            <button
              className="btn"
              type="submit"
              disabled={
                guardando
              }
            >
              {guardando
                ? "Guardando..."
                : "Guardar riesgo"}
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
  flexDirection:
    "column" as const,
  gap: 8,
  marginBottom: 20,
};

const inputStyle = {
  width: "100%",
  boxSizing:
    "border-box" as const,
  padding:
    "10px 12px",
  border:
    "1px solid #ccc",
  borderRadius: 8,
  fontSize: 16,
  backgroundColor:
    "#fff",
};