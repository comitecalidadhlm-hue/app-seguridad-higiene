"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

type Cliente = {
  id: string;
  razon_social: string | null;
  nombre_fantasia: string | null;
  cuit: string | null;
  email: string | null;
  telefono: string | null;
  direccion: string | null;
  localidad: string | null;
  provincia: string | null;
  observaciones: string | null;
  activo: boolean;
};

export default function EditarClientePage() {
  const params = useParams();
  const router = useRouter();

  const id = params.id as string;

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function cargarCliente() {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("clients")
        .select(
          `
          id,
          razon_social,
          nombre_fantasia,
          cuit,
          email,
          telefono,
          direccion,
          localidad,
          provincia,
          observaciones,
          activo
          `
        )
        .eq("id", id)
        .single();

      if (error) {
        setError(error.message);
        setCargando(false);
        return;
      }

      setCliente(data);
      setCargando(false);
    }

    if (id) {
      cargarCliente();
    }
  }, [id]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!cliente) return;

    setError("");
    setGuardando(true);

    const form = new FormData(event.currentTarget);
    const supabase = createClient();

    const razonSocial = String(
      form.get("razon_social") || ""
    ).trim();

    if (!razonSocial) {
      setError("La razón social es obligatoria.");
      setGuardando(false);
      return;
    }

    const { error: updateError } = await supabase
      .from("clients")
      .update({
        razon_social: razonSocial,
        nombre_fantasia: String(
          form.get("nombre_fantasia") || ""
        ).trim() || razonSocial,
        cuit: String(form.get("cuit") || "").trim() || null,
        email: String(form.get("email") || "").trim() || null,
        telefono:
          String(form.get("telefono") || "").trim() || null,
        direccion:
          String(form.get("direccion") || "").trim() || null,
        localidad:
          String(form.get("localidad") || "").trim() || null,
        provincia:
          String(form.get("provincia") || "").trim() || null,
        observaciones:
          String(form.get("observaciones") || "").trim() || null,
        activo: form.get("activo") === "on",
      })
      .eq("id", cliente.id);

    setGuardando(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    router.push(`/clientes/${cliente.id}`);
    router.refresh();
  }

  return (
    <>
      <Nav />

      <main className="container">
        {cargando && (
          <div className="card">
            <p>Cargando cliente...</p>
          </div>
        )}

        {error && !cliente && (
          <div className="card">
            <p style={{ color: "red" }}>
              Error al cargar el cliente: {error}
            </p>
          </div>
        )}

        {!cargando && cliente && (
          <>
            <h1>Editar cliente</h1>

            <div className="card">
              <form onSubmit={onSubmit}>
                <label>Razón social *</label>

                <input
                  className="input"
                  name="razon_social"
                  type="text"
                  defaultValue={cliente.razon_social || ""}
                  required
                />

                <label>Nombre de fantasía</label>

                <input
                  className="input"
                  name="nombre_fantasia"
                  type="text"
                  defaultValue={cliente.nombre_fantasia || ""}
                />

                <label>CUIT</label>

                <input
                  className="input"
                  name="cuit"
                  type="text"
                  defaultValue={cliente.cuit || ""}
                />

                <label>Correo electrónico</label>

                <input
                  className="input"
                  name="email"
                  type="email"
                  defaultValue={cliente.email || ""}
                />

                <label>Teléfono</label>

                <input
                  className="input"
                  name="telefono"
                  type="text"
                  defaultValue={cliente.telefono || ""}
                />

                <label>Dirección</label>

                <input
                  className="input"
                  name="direccion"
                  type="text"
                  defaultValue={cliente.direccion || ""}
                />

                <label>Localidad</label>

                <input
                  className="input"
                  name="localidad"
                  type="text"
                  defaultValue={cliente.localidad || ""}
                />

                <label>Provincia</label>

                <input
                  className="input"
                  name="provincia"
                  type="text"
                  defaultValue={cliente.provincia || ""}
                />

                <label>Observaciones</label>

                <textarea
                  className="input"
                  name="observaciones"
                  rows={5}
                  defaultValue={cliente.observaciones || ""}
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
                    defaultChecked={cliente.activo}
                  />

                  Cliente activo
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
                      router.push(`/clientes/${cliente.id}`)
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