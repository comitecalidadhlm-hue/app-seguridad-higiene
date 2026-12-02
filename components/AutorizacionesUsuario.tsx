
"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";

type Alcance = "global" | "cliente" | "establecimiento";

type Props = {
  usuarioId: string;
  rol: string;
  activo: boolean;
};

type Cliente = {
  id: string;
  razon_social: string;
  nombre_fantasia: string | null;
  activo: boolean;
};

type Establecimiento = {
  id: string;
  client_id: string;
  nombre: string;
  activo: boolean;
};

type Perfil = {
  id: string;
  nombre: string | null;
  apellido: string | null;
};

type Autorizacion = {
  id: string;
  usuario_id: string;
  alcance: Alcance;
  cliente_id: string | null;
  establecimiento_id: string | null;
  motivo: string;
  activo: boolean;
  autorizado_por: string;
  autorizado_en: string;
  revocado_por: string | null;
  revocado_en: string | null;
  motivo_revocacion: string | null;
};

const etiquetas: Record<Alcance, string> = {
  global: "Acceso global",
  cliente: "Por cliente",
  establecimiento: "Por establecimiento",
};

function fecha(valor: string | null) {
  if (!valor) return "—";

  return new Date(valor).toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    dateStyle: "short",
    timeStyle: "short",
  });
}

export default function AutorizacionesUsuario({
  usuarioId,
  rol,
  activo,
}: Props) {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [establecimientos, setEstablecimientos] =
    useState<Establecimiento[]>([]);
  const [perfiles, setPerfiles] = useState<Perfil[]>([]);
  const [autorizaciones, setAutorizaciones] =
    useState<Autorizacion[]>([]);

  const [alcance, setAlcance] =
    useState<Alcance>("cliente");

  const [clienteId, setClienteId] = useState("");
  const [establecimientoId, setEstablecimientoId] =
    useState("");

  const [motivo, setMotivo] = useState("");
  const [revocandoId, setRevocandoId] = useState("");
  const [motivoRevocacion, setMotivoRevocacion] =
    useState("");

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [permitido, setPermitido] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] =
    useState(false);
  const [mostrarHistorial, setMostrarHistorial] =
    useState(false);

  const elegible =
    rol === "tecnico" || rol === "consulta";

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError("");
    setPermitido(false);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("La sesión no está disponible.");
      }

      const { data: gestor, error: gestorError } =
        await supabase
          .from("profiles")
          .select("role, activo")
          .eq("id", user.id)
          .single();

      if (
        gestorError ||
        !gestor?.activo ||
        !["dueno", "administrador"].includes(gestor.role) ||
        user.id === usuarioId
      ) {
        throw new Error(
          "No posee permisos para gestionar estas autorizaciones."
        );
      }

      const [a, c, e, p] = await Promise.all([
        supabase
          .from("autorizaciones_acceso")
          .select("*")
          .eq("usuario_id", usuarioId)
          .order("autorizado_en", { ascending: false }),

        supabase
          .from("clients")
          .select("id, razon_social, nombre_fantasia, activo")
          .order("razon_social"),

        supabase
          .from("establishments")
          .select("id, client_id, nombre, activo")
          .order("nombre"),

        supabase
          .from("profiles")
          .select("id, nombre, apellido"),
      ]);

      const fallo = a.error || c.error || e.error || p.error;

      if (fallo) throw fallo;

      setAutorizaciones((a.data ?? []) as Autorizacion[]);
      setClientes((c.data ?? []) as Cliente[]);
      setEstablecimientos((e.data ?? []) as Establecimiento[]);
      setPerfiles((p.data ?? []) as Perfil[]);
      setPermitido(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar las autorizaciones."
      );
    } finally {
      setCargando(false);
    }
  }, [usuarioId]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const vigentes = autorizaciones.filter((a) => a.activo);

  const revocadas = autorizaciones.filter((a) => !a.activo);

  const clientesActivos = clientes.filter((c) => c.activo);

  const establecimientosDisponibles =
    establecimientos.filter(
      (e) => e.activo && e.client_id === clienteId
    );

  function nombreCliente(id: string | null) {
    const cliente = clientes.find((c) => c.id === id);

    return cliente
      ? cliente.nombre_fantasia || cliente.razon_social
      : id || "—";
  }

  function nombreEstablecimiento(id: string | null) {
    return establecimientos.find((e) => e.id === id)?.nombre
      || id
      || "—";
  }

  function nombrePerfil(id: string | null) {
    const perfil = perfiles.find((p) => p.id === id);

    if (!perfil) return id || "—";

    return `${perfil.nombre ?? ""} ${perfil.apellido ?? ""}`
      .trim() || id || "—";
  }

  function limpiarFormulario() {
    setAlcance("cliente");
    setClienteId("");
    setEstablecimientoId("");
    setMotivo("");
  }

  async function otorgar() {
    if (guardando || !permitido || !elegible || !activo) {
      return;
    }

    setError("");
    setMensaje("");

    if (!motivo.trim()) {
      setError("Ingresá el motivo de la autorización.");
      return;
    }

    if (
      alcance !== "global" &&
      !clientesActivos.some((c) => c.id === clienteId)
    ) {
      setError("Seleccioná un cliente activo.");
      return;
    }

    if (
      alcance === "establecimiento" &&
      !establecimientosDisponibles.some(
        (e) => e.id === establecimientoId
      )
    ) {
      setError("Seleccioná un establecimiento válido.");
      return;
    }

    const cliente =
      alcance === "global" ? null : clienteId;

    const establecimiento =
      alcance === "establecimiento"
        ? establecimientoId
        : null;

    const duplicada = vigentes.some(
      (a) =>
        a.alcance === alcance &&
        a.cliente_id === cliente &&
        a.establecimiento_id === establecimiento
    );

    if (duplicada) {
      setError("Ya existe una autorización vigente con ese alcance.");
      return;
    }

    if (
      alcance === "global" &&
      !window.confirm(
        "¿Confirmás el acceso global a todos los clientes y establecimientos?"
      )
    ) {
      return;
    }

    setGuardando(true);

    try {
      const supabase = createClient();

      const { error: rpcError } = await supabase.rpc(
        "otorgar_autorizacion",
        {
          p_usuario_id: usuarioId,
          p_alcance: alcance,
          p_motivo: motivo.trim(),
          p_cliente_id: cliente,
          p_establecimiento_id: establecimiento,
        }
      );

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      limpiarFormulario();
      setMostrarFormulario(false);

      await cargarDatos();

      setMensaje("Autorización otorgada correctamente.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo otorgar la autorización."
      );
    } finally {
      setGuardando(false);
    }
  }

  async function revocar(id: string) {
    if (guardando || !permitido) return;

    setError("");
    setMensaje("");

    if (!motivoRevocacion.trim()) {
      setError("Ingresá el motivo de la revocación.");
      return;
    }

    if (!window.confirm("¿Confirmás la revocación del permiso?")) {
      return;
    }

    setGuardando(true);

    try {
      const supabase = createClient();

      const { error: rpcError } = await supabase.rpc(
        "revocar_autorizacion",
        {
          p_autorizacion_id: id,
          p_motivo: motivoRevocacion.trim(),
        }
      );

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      setRevocandoId("");
      setMotivoRevocacion("");

      await cargarDatos();

      setMensaje("Autorización revocada correctamente.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo revocar la autorización."
      );
    } finally {
      setGuardando(false);
    }
  }

  function renderAutorizacion(a: Autorizacion) {
    return (
      <div
        key={a.id}
        style={{
          border: "1px solid #e2e8f0",
          borderRadius: 10,
          padding: 16,
          marginBottom: 10,
        }}
      >
        <div style={fila}>
          <strong>{etiquetas[a.alcance]}</strong>

          <span
            style={{
              color: a.activo ? "#15803d" : "#64748b",
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            {a.activo ? "Vigente" : "Revocada"}
          </span>
        </div>

        {a.cliente_id && (
          <p>Cliente: {nombreCliente(a.cliente_id)}</p>
        )}

        {a.establecimiento_id && (
          <p>
            Establecimiento:{" "}
            {nombreEstablecimiento(a.establecimiento_id)}
          </p>
        )}

        <p>Motivo: {a.motivo}</p>

        <div style={secundario}>
          Otorgada por: {nombrePerfil(a.autorizado_por)}
          <br />
          Fecha: {fecha(a.autorizado_en)}
        </div>

        {!a.activo && (
          <div style={{ ...secundario, marginTop: 12 }}>
            Revocada por: {nombrePerfil(a.revocado_por)}
            <br />
            Fecha: {fecha(a.revocado_en)}
            <br />
            Motivo: {a.motivo_revocacion || "—"}
          </div>
        )}

        {a.activo && revocandoId !== a.id && (
          <button
            type="button"
            style={botonRevocar}
            disabled={guardando}
            onClick={() => {
              setRevocandoId(a.id);
              setMotivoRevocacion("");
            }}
          >
            Revocar autorización
          </button>
        )}

        {a.activo && revocandoId === a.id && (
          <div style={{ marginTop: 16 }}>
            <label>Motivo de revocación *</label>

            <textarea
              className="input"
              rows={3}
              value={motivoRevocacion}
              disabled={guardando}
              onChange={(e) =>
                setMotivoRevocacion(e.target.value)
              }
              placeholder="Justificá la revocación..."
            />

            <div style={{ ...fila, marginTop: 10 }}>
              <button
                type="button"
                style={botonRevocar}
                disabled={guardando || !motivoRevocacion.trim()}
                onClick={() => revocar(a.id)}
              >
                Confirmar revocación
              </button>

              <button
                className="btn"
                type="button"
                disabled={guardando}
                onClick={() => {
                  setRevocandoId("");
                  setMotivoRevocacion("");
                }}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (cargando) {
    return (
      <div className="card" style={{ marginTop: 20 }}>
        Cargando autorizaciones...
      </div>
    );
  }

  if (!permitido) {
    return (
      <div className="card" style={{ marginTop: 20 }}>
        <h2>Autorizaciones de acceso</h2>
        <p>{error || "Acceso no permitido."}</p>
        <button
          className="btn"
          type="button"
          onClick={cargarDatos}
        >
          Actualizar
        </button>
      </div>
    );
  }

  return (
    <section className="card" style={{ marginTop: 20 }}>
      <div style={fila}>
        <div>
          <h2 style={{ margin: 0 }}>
            Autorizaciones de acceso
          </h2>

          <p style={secundario}>
            Gestión y trazabilidad de permisos individuales.
          </p>
        </div>

        {elegible && activo && (
          <button
            type="button"
            className="btn"
            disabled={guardando}
            onClick={() =>
              setMostrarFormulario(!mostrarFormulario)
            }
          >
            {mostrarFormulario
              ? "Cerrar formulario"
              : "Nueva autorización"}
          </button>
        )}
      </div>

      <div
        style={{
          background: "#f8fafc",
          borderRadius: 10,
          padding: 14,
          margin: "16px 0",
        }}
      >
        <strong>
          {!activo
            ? "Usuario inactivo"
            : !elegible
              ? "Acceso integral por rol"
              : vigentes.length === 0
                ? "Sin autorización registrada"
                : `${vigentes.length} autorización(es) vigente(s)`}
        </strong>

        <p style={{ ...secundario, marginBottom: 0 }}>
          {!elegible
            ? "El acceso administrativo se determina por el rol."
            : "Los permisos operativos dependen de las autorizaciones otorgadas y de las políticas de seguridad."}
        </p>
      </div>

      {error && (
        <p role="alert" style={{ color: "#dc2626" }}>
          {error}
        </p>
      )}

      {mensaje && (
        <p role="status" style={{ color: "#15803d" }}>
          {mensaje}
        </p>
      )}

      {mostrarFormulario && elegible && activo && (
        <div
          style={{
            border: "1px solid #e2e8f0",
            borderRadius: 10,
            padding: 18,
            marginBottom: 20,
          }}
        >
          <h3 style={{ marginTop: 0 }}>
            Otorgar autorización
          </h3>

          <div style={grilla}>
            <div>
              <label>Alcance *</label>

              <select
                className="input"
                value={alcance}
                disabled={guardando}
                onChange={(e) => {
                  setAlcance(e.target.value as Alcance);
                  setClienteId("");
                  setEstablecimientoId("");
                }}
              >
                <option value="cliente">Por cliente</option>
                <option value="establecimiento">
                  Por establecimiento
                </option>
                <option value="global">Acceso global</option>
              </select>
            </div>

            {alcance !== "global" && (
              <div>
                <label>Cliente *</label>

                <select
                  className="input"
                  value={clienteId}
                  disabled={guardando}
                  onChange={(e) => {
                    setClienteId(e.target.value);
                    setEstablecimientoId("");
                  }}
                >
                  <option value="">
                    Seleccionar cliente
                  </option>

                  {clientesActivos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre_fantasia || c.razon_social}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {alcance === "establecimiento" && (
              <div>
                <label>Establecimiento *</label>

                <select
                  className="input"
                  value={establecimientoId}
                  disabled={!clienteId || guardando}
                  onChange={(e) =>
                    setEstablecimientoId(e.target.value)
                  }
                >
                  <option value="">
                    Seleccionar establecimiento
                  </option>

                  {establecimientosDisponibles.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nombre}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {alcance === "global" && (
            <p style={{ color: "#b45309" }}>
              Esta autorización comprende todos los clientes
              y establecimientos.
            </p>
          )}

          <div style={{ marginTop: 16 }}>
            <label>Motivo de la autorización *</label>

            <textarea
              className="input"
              rows={3}
              value={motivo}
              disabled={guardando}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Justificación del acceso solicitado..."
            />
          </div>

          <div style={{ ...fila, marginTop: 16 }}>
            <button
              className="btn"
              type="button"
              disabled={guardando || !motivo.trim()}
              onClick={otorgar}
            >
              {guardando
                ? "Procesando..."
                : "Otorgar autorización"}
            </button>

            <button
              className="btn"
              type="button"
              disabled={guardando}
              onClick={() => {
                limpiarFormulario();
                setMostrarFormulario(false);
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      <h3>Autorizaciones vigentes ({vigentes.length})</h3>

      {vigentes.length === 0 ? (
        <p style={secundario}>
          No hay autorizaciones vigentes registradas.
        </p>
      ) : (
        vigentes.map(renderAutorizacion)
      )}

      <div
        style={{
          borderTop: "1px solid #e2e8f0",
          paddingTop: 16,
          marginTop: 16,
        }}
      >
        <div style={fila}>
          <strong>
            Historial de revocaciones ({revocadas.length})
          </strong>

          <button
            className="btn"
            type="button"
            onClick={() =>
              setMostrarHistorial(!mostrarHistorial)
            }
          >
            {mostrarHistorial ? "Ocultar" : "Ver historial"}
          </button>
        </div>

        {mostrarHistorial && (
          <div style={{ marginTop: 16 }}>
            {revocadas.length === 0 ? (
              <p style={secundario}>
                No hay autorizaciones revocadas.
              </p>
            ) : (
              revocadas.map(renderAutorizacion)
            )}
          </div>
        )}
      </div>
    </section>
  );
}

const fila = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap" as const,
  gap: 12,
};

const grilla = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 16,
};

const secundario = {
  color: "#64748b",
  fontSize: 13,
  lineHeight: 1.6,
};

const botonRevocar = {
  background: "#fff",
  color: "#b91c1c",
  border: "1px solid #fecaca",
  borderRadius: 8,
  padding: "9px 14px",
  cursor: "pointer",
  fontWeight: 600,
  marginTop: 12,
};
