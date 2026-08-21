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

export default function EditarEstablecimientoPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;
  const establecimientoId = params.establecimientoId as string;

  const [establecimiento, setEstablecimiento] =
    useState<Establecimiento | null>(null);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function cargarEstablecimiento() {
      const supabase = createClient();

      const { data, error } = await supabase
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
        .single();

      if (error) {
        setError(error.message);
        setCargando(false);
        return;
      }

      setEstablecimiento(data);
      setCargando(false);
    }

    if (clientId && establecimientoId) {
      cargarEstablecimiento();
    }
  }, [clientId, establecimientoId]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!establecimiento) return;

    setError("");
    setGuardando(true);

    const form = new FormData(event.currentTarget);

    const nombre = String(
      form.get("nombre") || ""
    ).trim();

    if (!nombre) {
      setError("El nombre del establecimiento es obligatorio.");
      setGuardando(false);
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

    const supabase = createClient();

    const { error: updateError } = await supabase
      .from("establishments")
      .update({
        nombre,
        actividad:
          String(form.get("actividad") || "").trim() || null,
        direccion:
          String(form.get("direccion") || "").trim() || null,
        localidad:
          String(form.get("localidad") || "").trim() || null,
        provincia:
          String(form.get("provincia") || "").trim() || null,
        cantidad_trabajadores: cantidadTrabajadores,
        superficie_m2: superficieM2,
        observaciones:
          String(form.get("observaciones") || "").trim() || null,
        activo: form.get("activo") === "on",
      })
      .eq("id", establecimientoId)
      .eq("client_id", clientId);

    setGuardando(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    router.push(
      `/clientes/${clientId}/establecimientos/${establecimientoId}`
    );

    router.refresh();
  }

  return (
    <>
      <Nav />

      <main className="container">
        {cargando && (
          <div className="card">
            <p>Cargando establecimiento...</p>
          </div>
        )}

        {error && !establecimiento && (
          <div className="card">
            <p style={{ color: "red" }}>
              Error al cargar el establecimiento: {error}
            </p>
          </div>
        )}

        {!cargando && establecimiento && (
          <>
            <h1>Editar establecimiento</h1>

            <div className="card">
              <form onSubmit={onSubmit}>
                <label>Nombre del establecimiento *</label>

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
                  defaultValue={establecimiento.actividad || ""}
                />

                <label>Dirección</label>

                <input
                  className="input"
                  name="direccion"
                  type="text"
                  defaultValue={establecimiento.direccion || ""}
                />

                <label>Localidad</label>

                <input
                  className="input"
                  name="localidad"
                  type="text"
                  defaultValue={establecimiento.localidad || ""}
                />

                <label>Provincia</label>

                <input
                  className="input"
                  name="provincia"
                  type="text"
                  defaultValue={establecimiento.provincia || ""}
                />

                <label>Cantidad de trabajadores</label>

                <input
                  className="input"
                  name="cantidad_trabajadores"
                  type="number"
                  min="0"
                  defaultValue={
                    establecimiento.cantidad_trabajadores ?? ""
                  }
                />

                <label>Superficie aproximada en m²</label>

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
                    defaultChecked={establecimiento.activo}
                  />

                  Establecimiento activo
                </label>

                {error && (
                  <div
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
                      router.push(
                        `/clientes/${clientId}/establecimientos/${establecimientoId}`
                      )
                    }
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </div>
          </>
        )}
      </main>
    </>
  );
}