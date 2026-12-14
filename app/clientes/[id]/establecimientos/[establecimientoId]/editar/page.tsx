
"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Establecimiento = {
  id: string;
  client_id: string;
  nombre: string;
  direccion: string | null;
  localidad: string | null;
  provincia: string | null;
  actividad: string | null;
  cantidad_trabajadores: number | null;
  superficie_m2: number | null;
  observaciones: string | null;
  activo: boolean;
};

async function verificarPermisoAdministrativo() {
  const supabase = createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return false;
  }

  const { data: perfil, error: perfilError } =
    await supabase
      .from("profiles")
      .select("role, activo")
      .eq("id", user.id)
      .single();

  if (perfilError || !perfil) {
    return false;
  }

  if (perfil.activo !== true) {
    return false;
  }

  return (
    perfil.role === "dueno" ||
    perfil.role === "administrador"
  );
}

export default function EditarEstablecimientoPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;
  const establecimientoId =
    params.establecimientoId as string;

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [autorizado, setAutorizado] = useState(false);
  const [error, setError] = useState("");

  const baseUrl =
    `/clientes/${clientId}/establecimientos/${establecimientoId}`;

  useEffect(() => {
    let vigente = true;

    async function cargarEstablecimiento() {
      setCargando(true);
      setError("");
      setAutorizado(false);
      setEstablecimiento(null);

      try {
        const permiso =
          await verificarPermisoAdministrativo();

        if (!vigente) return;

        if (!permiso) {
          return;
        }

        const supabase = createClient();

        const { data, error: consultaError } =
          await supabase
            .from("establishments")
            .select(`
              id,
              client_id,
              nombre,
              direccion,
              localidad,
              provincia,
              actividad,
              cantidad_trabajadores,
              superficie_m2,
              observaciones,
              activo
            `)
            .eq("id", establecimientoId)
            .eq("client_id", clientId)
            .maybeSingle();

        if (!vigente) return;

        if (consultaError) {
          console.error(consultaError);

          setError(
            "No se pudo verificar el establecimiento."
          );

          return;
        }

        if (!data) {
          return;
        }

        setEstablecimiento(data);
        setAutorizado(true);
      } catch (err) {
        console.error(err);

        if (vigente) {
          setError(
            "No se pudo verificar el acceso."
          );
        }
      } finally {
        if (vigente) {
          setCargando(false);
        }
      }
    }

    if (clientId && establecimientoId) {
      cargarEstablecimiento();
    }

    return () => {
      vigente = false;
    };
  }, [clientId, establecimientoId]);

  async function onSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !establecimiento ||
      !autorizado ||
      guardando
    ) {
      return;
    }

    const form = new FormData(event.currentTarget);

    setError("");
    setGuardando(true);

    try {
      const permiso =
        await verificarPermisoAdministrativo();

      if (!permiso) {
        setAutorizado(false);
        setEstablecimiento(null);
        return;
      }

      const nombre = String(
        form.get("nombre") || ""
      ).trim();

      if (!nombre) {
        setError(
          "El nombre del establecimiento es obligatorio."
        );
        return;
      }

      const cantidadTexto = String(
        form.get("cantidad_trabajadores") || ""
      ).trim();

      const superficieTexto = String(
        form.get("superficie_m2") || ""
      ).trim();

      const cantidadTrabajadores =
        cantidadTexto === ""
          ? null
          : Number(cantidadTexto);

      const superficieM2 =
        superficieTexto === ""
          ? null
          : Number(superficieTexto);

      if (
        cantidadTrabajadores !== null &&
        (
          !Number.isSafeInteger(cantidadTrabajadores) ||
          cantidadTrabajadores < 0
        )
      ) {
        setError(
          "La cantidad de trabajadores debe ser un número entero mayor o igual a cero."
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
          "La superficie debe ser un número válido mayor o igual a cero."
        );
        return;
      }

      const supabase = createClient();

      const { data, error: updateError } =
        await supabase
          .from("establishments")
          .update({
            nombre,

            actividad:
              String(
                form.get("actividad") || ""
              ).trim() || null,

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

            cantidad_trabajadores:
              cantidadTrabajadores,

            superficie_m2:
              superficieM2,

            observaciones:
              String(
                form.get("observaciones") || ""
              ).trim() || null,

            activo:
              form.get("activo") === "on",
          })
          .eq("id", establecimientoId)
          .eq("client_id", clientId)
          .select("id")
          .maybeSingle();

      if (updateError) {
        console.error(updateError);

        setError(
          "No se pudieron guardar los cambios. Verificá los datos y los permisos vigentes."
        );

        return;
      }

      if (!data) {
        setError(
          "No se modificó el establecimiento. Es posible que los permisos hayan cambiado."
        );

        return;
      }

      router.push(baseUrl);
      router.refresh();

    } catch (err) {
      console.error(err);

      setError(
        "Ocurrió un error inesperado al guardar los cambios."
      );
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <>
        <Nav />

        <main className="container">
          <h1>Establecimientos</h1>

          <div className="card">
            <p>
              Verificando permisos y cargando
              establecimiento...
            </p>
          </div>
        </main>
      </>
    );
  }

  if (!autorizado || !establecimiento) {
    return (
      <>
        <Nav />

        <main className="container">
          <h1>Establecimientos</h1>

          <div
            className="card"
            style={{
              textAlign: "center",
              padding: "40px 24px",
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                margin: "0 auto 18px",
                borderRadius: 12,
                background: "#edf2f7",
                color: "#64748b",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                width="23"
                height="23"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>

            <h2>Acceso restringido</h2>

            <p
              style={{
                maxWidth: 440,
                margin: "16px auto",
                color: "#64748b",
                lineHeight: 1.7,
              }}
            >
              {error ||
                "No tenés permisos para editar este establecimiento o el registro no se encuentra disponible. Esta función está reservada a usuarios administrativos habilitados."}
            </p>

            <button
              type="button"
              className="btn"
              onClick={() =>
                router.push("/clientes")
              }
            >
              Volver a clientes
            </button>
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
            maxWidth: 1100,
            margin: "0 auto",
          }}
        >
          <h1>Editar establecimiento</h1>

          <p
            style={{
              color: "#64748b",
              marginBottom: 20,
            }}
          >
            Actualización de datos administrativos
            del establecimiento.
          </p>

          <div className="card">
            <form onSubmit={onSubmit}>
              <label>
                Nombre del establecimiento *
              </label>

              <input
                className="input"
                name="nombre"
                type="text"
                defaultValue={establecimiento.nombre}
                required
              />

              <label>Actividad</label>

              <input
                className="input"
                name="actividad"
                type="text"
                defaultValue={
                  establecimiento.actividad || ""
                }
              />

              <label>Dirección</label>

              <input
                className="input"
                name="direccion"
                type="text"
                defaultValue={
                  establecimiento.direccion || ""
                }
              />

              <label>Localidad</label>

              <input
                className="input"
                name="localidad"
                type="text"
                defaultValue={
                  establecimiento.localidad || ""
                }
              />

              <label>Provincia</label>

              <input
                className="input"
                name="provincia"
                type="text"
                defaultValue={
                  establecimiento.provincia || ""
                }
              />

              <label>Cantidad de trabajadores</label>

              <input
                className="input"
                name="cantidad_trabajadores"
                type="number"
                min="0"
                step="1"
                defaultValue={
                  establecimiento.cantidad_trabajadores ??
                  ""
                }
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
                defaultValue={
                  establecimiento.superficie_m2 ?? ""
                }
              />

              <label>Observaciones</label>

              <textarea
                className="input"
                name="observaciones"
                rows={5}
                defaultValue={
                  establecimiento.observaciones || ""
                }
              />

              <label
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  marginTop: 16,
                }}
              >
                <input
                  name="activo"
                  type="checkbox"
                  defaultChecked={
                    establecimiento.activo
                  }
                />

                Establecimiento activo
              </label>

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
                  flexWrap: "wrap",
                  marginTop: 20,
                }}
              >
                <button
                  className="btn"
                  type="submit"
                  disabled={guardando}
                >
                  {guardando
                    ? "Guardando..."
                    : "Guardar cambios"}
                </button>

                <button
                  className="btn"
                  type="button"
                  disabled={guardando}
                  onClick={() =>
                    router.push(baseUrl)
                  }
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
