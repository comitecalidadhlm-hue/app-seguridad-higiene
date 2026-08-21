"use client";

import { FormEvent, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase";

export default function NuevoEstablecimientoPage() {
  const params = useParams();
  const router = useRouter();

  const clientId = params.id as string;

  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setGuardando(true);

    try {
      const form = new FormData(event.currentTarget);
      const supabase = createClient();

      const nombre = String(form.get("nombre") || "").trim();

      if (!nombre) {
        setError("El nombre del establecimiento es obligatorio.");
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

      const { error: insertError } = await supabase
        .from("establishments")
        .insert({
          client_id: clientId,
          nombre,
          direccion:
            String(form.get("direccion") || "").trim() || null,
          localidad:
            String(form.get("localidad") || "").trim() || null,
          provincia:
            String(form.get("provincia") || "").trim() || null,
          actividad:
            String(form.get("actividad") || "").trim() || null,
          cantidad_trabajadores: cantidadTrabajadores,
          superficie_m2: superficieM2,
          observaciones:
            String(form.get("observaciones") || "").trim() || null,
          activo: true,
        });

      if (insertError) {
        setError(
          `No se pudo guardar el establecimiento: ${insertError.message}`
        );
        return;
      }

      router.push(
        `/clientes/${clientId}/establecimientos`
      );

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
          <h1>Nuevo establecimiento</h1>

          <div className="card">
            <form onSubmit={onSubmit}>
              <label>Nombre del establecimiento *</label>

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

              <label>Cantidad de trabajadores</label>

              <input
                className="input"
                name="cantidad_trabajadores"
                type="number"
                min="0"
                placeholder="Ej.: 25"
              />

              <label>Superficie aproximada en m²</label>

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
                    : "Guardar establecimiento"}
                </button>

                <button
                  className="btn"
                  type="button"
                  disabled={guardando}
                  onClick={() =>
                    router.push(
                      `/clientes/${clientId}/establecimientos`
                    )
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