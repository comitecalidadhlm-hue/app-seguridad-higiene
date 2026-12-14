
"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type EstadoAcceso =
  | "verificando"
  | "autorizado"
  | "restringido"
  | "error";

export default function NuevoEstablecimientoPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;

  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  const [estadoAcceso, setEstadoAcceso] =
    useState<EstadoAcceso>("verificando");

  const [clienteNombre, setClienteNombre] =
    useState("");

  const [clienteVerificado, setClienteVerificado] =
    useState("");

  const baseUrl =
    `/clientes/${clientId}/establecimientos`;

  useEffect(() => {
    let vigente = true;

    async function verificarAcceso() {
      setEstadoAcceso("verificando");
      setClienteVerificado("");
      setError("");

      try {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (!vigente) return;

        if (authError || !user) {
          setEstadoAcceso("restringido");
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

        if (!vigente) return;

        if (perfilError) {
          console.error(perfilError);
          setEstadoAcceso("error");
          return;
        }

        const autorizado =
          perfil?.activo === true &&
          (
            perfil.role === "dueno" ||
            perfil.role === "administrador"
          );

        if (!autorizado) {
          setEstadoAcceso("restringido");
          return;
        }

        const {
          data: cliente,
          error: clienteError,
        } = await supabase
          .from("clients")
          .select("id, razon_social, activo")
          .eq("id", clientId)
          .maybeSingle();

        if (!vigente) return;

        if (clienteError) {
          console.error(clienteError);
          setEstadoAcceso("error");
          return;
        }

        if (!cliente || !cliente.activo) {
          setEstadoAcceso("restringido");
          return;
        }

        setClienteNombre(cliente.razon_social);
        setClienteVerificado(clientId);
        setEstadoAcceso("autorizado");

      } catch (err) {
        console.error(err);

        if (vigente) {
          setEstadoAcceso("error");
        }
      }
    }

    if (clientId) {
      verificarAcceso();
    }

    return () => {
      vigente = false;
    };
  }, [clientId]);

  async function onSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      estadoAcceso !== "autorizado" ||
      clienteVerificado !== clientId ||
      guardando
    ) {
      return;
    }

    setError("");
    setGuardando(true);

    try {
      const form = new FormData(event.currentTarget);
      const supabase = createClient();

      // VERIFICACIÓN DE IDENTIDAD

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setEstadoAcceso("restringido");
        return;
      }

      // VERIFICACIÓN DE PERMISOS ANTES DE GUARDAR

      const {
        data: perfil,
        error: perfilError,
      } = await supabase
        .from("profiles")
        .select("role, activo")
        .eq("id", user.id)
        .maybeSingle();

      if (perfilError) {
        console.error(perfilError);

        setError(
          "No se pudieron verificar los permisos."
        );

        return;
      }

      const autorizado =
        perfil?.activo === true &&
        (
          perfil.role === "dueno" ||
          perfil.role === "administrador"
        );

      if (!autorizado) {
        setEstadoAcceso("restringido");
        return;
      }

      // VERIFICACIÓN DEL CLIENTE

      const {
        data: cliente,
        error: clienteError,
      } = await supabase
        .from("clients")
        .select("id, activo")
        .eq("id", clientId)
        .maybeSingle();

      if (clienteError) {
        console.error(clienteError);

        setError(
          "No se pudo verificar el cliente."
        );

        return;
      }

      if (!cliente || !cliente.activo) {
        setEstadoAcceso("restringido");
        return;
      }

      // VALIDACIÓN DE DATOS

      const nombre = String(
        form.get("nombre") || ""
      ).trim();

      if (!nombre) {
        setError(
          "El nombre del establecimiento es obligatorio."
        );

        return;
      }

      const cantidadTrabajadoresTexto = String(
        form.get("cantidad_trabajadores") || ""
      ).trim();

      const superficieTexto = String(
        form.get("superficie_m2") || ""
      ).trim();

      const cantidadTrabajadores =
        cantidadTrabajadoresTexto === ""
          ? null
          : Number(cantidadTrabajadoresTexto);

      const superficieM2 =
        superficieTexto === ""
          ? null
          : Number(superficieTexto);

      if (
        cantidadTrabajadores !== null &&
        (
          !Number.isInteger(cantidadTrabajadores) ||
          cantidadTrabajadores < 0
        )
      ) {
        setError(
          "Ingresá una cantidad válida de trabajadores."
        );

        return;
      }

      if (
        superficieM2 !== null &&
        (
          !Number.isFinite(superficieM2) ||
          superficieM2 < 0
        )
      ) {
        setError(
          "Ingresá una superficie válida."
        );

        return;
      }

      // REGISTRO DEL ESTABLECIMIENTO

      const { error: insertError } =
        await supabase
          .from("establishments")
          .insert({
            client_id: clientId,
            nombre,

            direccion:
              String(
                form.get("direccion") || ""
              ).trim() || null,

            localidad:
              String(
                form.get("localidad") || ""
              ).trim() || null,

            provincia:
              String(
                form.get("provincia") || ""
              ).trim() || null,

            actividad:
              String(
                form.get("actividad") || ""
              ).trim() || null,

            cantidad_trabajadores:
              cantidadTrabajadores,

            superficie_m2:
              superficieM2,

            observaciones:
              String(
                form.get("observaciones") || ""
              ).trim() || null,

            activo: true,
          });

      if (insertError) {
        console.error(insertError);

        if (insertError.code === "42501") {
          setEstadoAcceso("restringido");
          return;
        }

        setError(
          "No se pudo guardar el establecimiento. Verificá los datos e intentá nuevamente."
        );

        return;
      }

      router.push(baseUrl);
      router.refresh();

    } catch (err) {
      console.error(err);

      setError(
        "Ocurrió un error inesperado al guardar el establecimiento."
      );

    } finally {
      setGuardando(false);
    }
  }

  // VERIFICACIÓN INICIAL

  if (
    estadoAcceso === "verificando" ||
    (
      estadoAcceso === "autorizado" &&
      clienteVerificado !== clientId
    )
  ) {
    return (
      <>
        <Nav />

        <main className="container">
          <h1>Nuevo establecimiento</h1>

          <div className="card">
            Verificando permisos de acceso...
          </div>
        </main>
      </>
    );
  }

  // ACCESO RESTRINGIDO

  if (estadoAcceso === "restringido") {
    return (
      <>
        <Nav />

        <main className="container">
          <h1>Establecimientos</h1>

          <div
            className="card"
            style={{
              textAlign: "center",
              padding: "40px 20px",
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 14,
                background: "#eef2f7",
                color: "#64748b",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 16px",
              }}
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>

            <h2>Acceso restringido</h2>

            <p
              style={{
                color: "#64748b",
                maxWidth: 480,
                margin: "12px auto 20px",
                lineHeight: 1.7,
              }}
            >
              No tenés permisos para crear
              establecimientos en este cliente.
              Esta función está reservada a usuarios
              administrativos habilitados y clientes
              activos.
            </p>

            <button
              className="btn"
              type="button"
              onClick={() => router.push("/clientes")}
            >
              Volver a clientes
            </button>
          </div>
        </main>
      </>
    );
  }

  // ERROR DE VERIFICACIÓN

  if (estadoAcceso === "error") {
    return (
      <>
        <Nav />

        <main className="container">
          <h1>Nuevo establecimiento</h1>

          <div
            className="card"
            style={{
              textAlign: "center",
              padding: 30,
            }}
          >
            <h2>
              No se pudieron verificar los permisos
            </h2>

            <p>
              Por seguridad, el formulario no está
              disponible. Intentá nuevamente.
            </p>

            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <button
                className="btn"
                type="button"
                onClick={() => window.location.reload()}
              >
                Reintentar
              </button>

              <button
                className="btn"
                type="button"
                onClick={() => router.push("/clientes")}
              >
                Volver a clientes
              </button>
            </div>
          </div>
        </main>
      </>
    );
  }

  // FORMULARIO AUTORIZADO

  return (
    <>
      <Nav />

      <main className="container">
        <div
          style={{
            maxWidth: 1100,
            margin: "0 auto",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 15,
              flexWrap: "wrap",
              marginBottom: 20,
            }}
          >
            <div>
              <h1 style={{ marginBottom: 6 }}>
                Nuevo establecimiento
              </h1>

              <p
                style={{
                  margin: 0,
                  color: "#64748b",
                }}
              >
                Cliente: {clienteNombre}
              </p>
            </div>

            <button
              className="btn"
              type="button"
              disabled={guardando}
              onClick={() => router.push(baseUrl)}
            >
              Volver
            </button>
          </div>

          <div
            className="card"
            style={{ marginBottom: 16 }}
          >
            <strong>
              Acceso administrativo autorizado
            </strong>

            <p
              style={{
                color: "#64748b",
                fontSize: 13,
                marginBottom: 0,
              }}
            >
              Registro de establecimientos asociados
              al cliente seleccionado.
            </p>
          </div>

          <div className="card">
            <form onSubmit={onSubmit}>
              <fieldset
                disabled={guardando}
                style={{
                  border: 0,
                  padding: 0,
                  margin: 0,
                  minWidth: 0,
                }}
              >
                <label>
                  Nombre del establecimiento *
                </label>

                <input
                  className="input"
                  name="nombre"
                  type="text"
                  placeholder="Ej.: Planta Industrial Santa Rosa"
                  required
                />

                <label>Actividad</label>

                <input
                  className="input"
                  name="actividad"
                  type="text"
                  placeholder="Ej.: Industria metalúrgica"
                />

                <label>Dirección</label>

                <input
                  className="input"
                  name="direccion"
                  type="text"
                  placeholder="Calle y número"
                />

                <label>Localidad</label>

                <input
                  className="input"
                  name="localidad"
                  type="text"
                  placeholder="Localidad"
                />

                <label>Provincia</label>

                <input
                  className="input"
                  name="provincia"
                  type="text"
                  placeholder="Provincia"
                />

                <label>
                  Cantidad de trabajadores
                </label>

                <input
                  className="input"
                  name="cantidad_trabajadores"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Ej.: 25"
                />

                <label>
                  Superficie aproximada en m²
                </label>

                <input
                  className="input"
                  name="superficie_m2"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Ej.: 1500"
                />

                <label>Observaciones</label>

                <textarea
                  className="input"
                  name="observaciones"
                  rows={5}
                  placeholder="Información adicional del establecimiento..."
                />
              </fieldset>

              {error && (
                <div
                  role="alert"
                  style={{
                    marginTop: 16,
                    padding: 12,
                    borderRadius: 8,
                    background: "#fee2e2",
                    color: "#991b1b",
                  }}
                >
                  {error}
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  gap: 10,
                  marginTop: 20,
                  flexWrap: "wrap",
                }}
              >
                <button
                  className="btn"
                  type="submit"
                  disabled={guardando}
                >
                  {guardando
                    ? "Guardando..."
                    : "Guardar establecimiento"}
                </button>

                <button
                  className="btn"
                  type="button"
                  disabled={guardando}
                  onClick={() => router.push(baseUrl)}
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
    </>
  );
}
