
"use client";

import { useEffect, useState } from "react";
import type { FormEvent, ChangeEvent } from "react";
import { createClient } from "@/lib/supabase";

const BUCKET = "identidad-visual";

const valoresIniciales = {
  nombre_comercial: "Seguridad e Higiene",
  logo_url: null as string | null,
  color_principal: "#2563EB",
  color_secundario: "#122340",
};

type Identidad = typeof valoresIniciales;

function contraste(hex: string) {
  const rgb = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045
      ? c / 12.92
      : Math.pow((c + 0.055) / 1.055, 2.4);
  });

  const l = rgb[0] * 0.2126 +
    rgb[1] * 0.7152 +
    rgb[2] * 0.0722;

  return l > 0.179 ? "#000000" : "#FFFFFF";
}

export default function IdentidadVisual() {
  const [datos, setDatos] =
    useState<Identidad>(valoresIniciales);

  const [archivo, setArchivo] =
    useState<File | null>(null);

  const [vistaLocal, setVistaLocal] = useState("");
  const [cargando, setCargando] = useState(true);
  const [cargado, setCargado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [actualizado, setActualizado] = useState("");

  async function cargar() {
    setCargando(true);
    setCargado(false);
    setError("");

    try {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("configuracion_identidad")
        .select("*")
        .eq("id", 1)
        .single();

      if (error || !data) {
        throw error || new Error("Registro inexistente");
      }

      setDatos({
        nombre_comercial: data.nombre_comercial,
        logo_url: data.logo_url,
        color_principal: data.color_principal,
        color_secundario: data.color_secundario,
      });

      setActualizado(data.updated_at);
      setArchivo(null);
      setCargado(true);
    } catch (e) {
      console.error(e);
      setError("No se pudo cargar la identidad visual.");
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  useEffect(() => {
    if (!archivo) {
      setVistaLocal("");
      return;
    }

    const url = URL.createObjectURL(archivo);
    setVistaLocal(url);

    return () => URL.revokeObjectURL(url);
  }, [archivo]);

  function seleccionarLogo(
    evento: ChangeEvent<HTMLInputElement>
  ) {
    const seleccionado = evento.target.files?.[0];

    evento.target.value = "";

    if (!seleccionado) return;

    setError("");
    setMensaje("");

    const formatos = [
      "image/png",
      "image/jpeg",
      "image/webp",
    ];

    if (!formatos.includes(seleccionado.type)) {
      setError("Seleccioná una imagen PNG, JPG o WebP.");
      return;
    }

    if (seleccionado.size > 2097152) {
      setError("La imagen no puede superar los 2 MB.");
      return;
    }

    setArchivo(seleccionado);
  }

  function quitarLogo() {
    setArchivo(null);
    setDatos((prev) => ({
      ...prev,
      logo_url: null,
    }));
    setMensaje("");
    setError("");
  }

  function restablecer() {
    setDatos({ ...valoresIniciales });
    setArchivo(null);
    setError("");
    setMensaje(
      "Diseño original seleccionado. Guardá los cambios para confirmarlo."
    );
  }

  async function guardar(
    evento: FormEvent<HTMLFormElement>
  ) {
    evento.preventDefault();

    if (guardando || !cargado) return;

    setGuardando(true);
    setMensaje("");
    setError("");

    let rutaNueva: string | null = null;
    let confirmado = false;

    const supabase = createClient();

    try {
      const { data: { user }, error: authError } =
        await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Sesión no válida.");
      }

      const { data: perfil, error: perfilError } =
        await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

      if (perfilError || perfil?.role !== "dueno") {
        throw new Error("No tenés permisos suficientes.");
      }

      const nombre = datos.nombre_comercial.trim();

      if (!nombre) {
        throw new Error("Ingresá el nombre comercial.");
      }

      const colorValido = /^#[0-9a-fA-F]{6}$/;

      if (
        !colorValido.test(datos.color_principal) ||
        !colorValido.test(datos.color_secundario)
      ) {
        throw new Error("Los colores seleccionados no son válidos.");
      }

      let logoUrl = datos.logo_url;

      if (archivo) {
        const extension =
          archivo.type === "image/png"
            ? "png"
            : archivo.type === "image/webp"
              ? "webp"
              : "jpg";

        rutaNueva =
          `logos/${crypto.randomUUID()}.${extension}`;

        const { error: errorCarga } =
          await supabase.storage
            .from(BUCKET)
            .upload(rutaNueva, archivo, {
              contentType: archivo.type,
              upsert: false,
            });

        if (errorCarga) throw errorCarga;

        const { data } = supabase.storage
          .from(BUCKET)
          .getPublicUrl(rutaNueva);

        logoUrl = data.publicUrl;
      }

      const nuevosDatos = {
        nombre_comercial: nombre,
        logo_url: logoUrl,
        color_principal: datos.color_principal,
        color_secundario: datos.color_secundario,
      };

      const { data, error: errorGuardado } =
        await supabase
          .from("configuracion_identidad")
          .update(nuevosDatos)
          .eq("id", 1)
          .select("*")
          .single();

      if (errorGuardado || !data) {
        throw errorGuardado ||
          new Error("No se guardaron los cambios.");
      }

      confirmado = true;

      setDatos(nuevosDatos);
      setActualizado(data.updated_at);
      setArchivo(null);

      setMensaje(
        "La identidad visual se guardó correctamente."
      );

      window.dispatchEvent(
        new Event("identidad-actualizada")
      );

    } catch (e) {
      console.error(e);

      // Conservamos los archivos si no podemos confirmar
      // el estado final de la operación en la base de datos.
      if (rutaNueva && !confirmado) {
        console.warn("Revisar archivo cargado:", rutaNueva);
      }

      setError(
        e instanceof Error
          ? e.message
          : "No se pudieron guardar los cambios."
      );
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <section className="card">
        Cargando identidad visual...
      </section>
    );
  }

  if (!cargado) {
    return (
      <section className="card">
        <p role="alert">{error}</p>
        <button
          type="button"
          className="btn"
          onClick={cargar}
        >
          Reintentar
        </button>
      </section>
    );
  }

  const logo = vistaLocal || datos.logo_url;

  const iniciales = datos.nombre_comercial
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((palabra) => palabra[0])
    .join("")
    .toUpperCase() || "SH";

  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>
        Identidad visual
      </h2>

      <p style={{ color: "#64748b" }}>
        Personalizá la imagen institucional de la aplicación.
      </p>

      <form onSubmit={guardar}>
        <fieldset
          disabled={guardando}
          style={{
            border: 0,
            padding: 0,
            margin: 0,
            minWidth: 0,
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
              gap: 24,
            }}
          >
            <div>
              <label htmlFor="nombre-identidad">
                <strong>Nombre comercial</strong>
              </label>

              <input
                id="nombre-identidad"
                className="input"
                required
                maxLength={100}
                value={datos.nombre_comercial}
                onChange={(e) => {
                  setMensaje("");
                  setDatos((prev) => ({
                    ...prev,
                    nombre_comercial: e.target.value,
                  }));
                }}
                style={{
                  width: "100%",
                  margin: "8px 0 24px",
                }}
              />

              <strong>Logotipo institucional</strong>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  margin: "14px 0",
                  flexWrap: "wrap",
                }}
              >
                <div
                  style={{
                    width: 90,
                    height: 90,
                    borderRadius: 16,
                    background: logo
                      ? "#ffffff"
                      : datos.color_secundario,
                    border: "1px solid #e2e8f0",
                    color: contraste(datos.color_secundario),
                    display: "grid",
                    placeItems: "center",
                    overflow: "hidden",
                    fontSize: 24,
                    fontWeight: 700,
                  }}
                >
                  {logo ? (
                    <img
                      src={logo}
                      alt="Logotipo institucional"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                      }}
                    />
                  ) : (
                    iniciales
                  )}
                </div>

                <div style={{ flex: 1, minWidth: 160 }}>
                  <input
                    id="logo-institucional"
                    aria-label="Cargar logotipo institucional"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={seleccionarLogo}
                    style={{ maxWidth: "100%" }}
                  />

                  <p
                    style={{
                      fontSize: 12,
                      color: "#64748b",
                    }}
                  >
                    PNG, JPG o WebP. Máximo 2 MB.
                  </p>

                  {logo && (
                    <button
                      type="button"
                      onClick={quitarLogo}
                      className="btn"
                      style={{
                        background: "#fee2e2",
                        color: "#b91c1c",
                      }}
                    >
                      Quitar logotipo
                    </button>
                  )}
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gap: 18,
                  marginTop: 24,
                }}
              >
                {([
                  {
                    campo: "color_principal",
                    titulo: "Color principal",
                    detalle: "Botones y elementos activos",
                  },
                  {
                    campo: "color_secundario",
                    titulo: "Color secundario",
                    detalle: "Menú lateral",
                  },
                ] as const).map((item) => (
                  <div
                    key={item.campo}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 14,
                      padding: 14,
                      border: "1px solid #e2e8f0",
                      borderRadius: 12,
                    }}
                  >
                    <input
                      id={item.campo}
                      type="color"
                      value={datos[item.campo]}
                      onChange={(e) => {
                        setMensaje("");
                        setDatos((prev) => ({
                          ...prev,
                          [item.campo]: e.target.value,
                        }));
                      }}
                      style={{
                        width: 52,
                        height: 48,
                        cursor: "pointer",
                        border: 0,
                        padding: 0,
                        background: "transparent",
                      }}
                    />

                    <div>
                      <label htmlFor={item.campo}>
                        <strong>{item.titulo}</strong>
                      </label>

                      <div style={{
                        color: "#64748b",
                        fontSize: 12,
                      }}>
                        {item.detalle}
                      </div>

                      <div style={{ fontSize: 13 }}>
                        {datos[item.campo].toUpperCase()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <strong>Vista previa</strong>

              <p style={{
                fontSize: 13,
                color: "#64748b",
              }}>
                Los cambios se visualizan antes de guardar.
              </p>

              <div
                style={{
                  display: "flex",
                  minHeight: 280,
                  background: "#f1f5f9",
                  border: "1px solid #e2e8f0",
                  borderRadius: 14,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: "40%",
                    padding: 14,
                    background: datos.color_secundario,
                    color: contraste(datos.color_secundario),
                    overflowWrap: "anywhere",
                  }}
                >
                  {logo ? (
                    <img
                      src={logo}
                      alt="Vista previa del logo"
                      style={{
                        width: 48,
                        height: 48,
                        objectFit: "contain",
                        background: "#ffffff",
                        borderRadius: 8,
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: 10,
                        background: datos.color_principal,
                        color: contraste(datos.color_principal),
                        display: "grid",
                        placeItems: "center",
                        fontWeight: 700,
                      }}
                    >
                      {iniciales}
                    </div>
                  )}

                  <h4 style={{ fontSize: 13 }}>
                    {datos.nombre_comercial}
                  </h4>

                  {[
                    "Inicio",
                    "Clientes",
                    "Actividades",
                    "Documentos",
                    "Configuración",
                  ].map((item, i) => (
                    <div
                      key={item}
                      style={{
                        padding: "9px 7px",
                        borderRadius: 7,
                        fontSize: 11,
                        marginBottom: 4,
                        background: i === 0
                          ? datos.color_principal
                          : "transparent",
                        color: i === 0
                          ? contraste(datos.color_principal)
                          : "inherit",
                      }}
                    >
                      {item}
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: 14,
                    color: "#172554",
                  }}
                >
                  <strong>Panel de gestión</strong>

                  {[
                    "Clientes",
                    "Actividades",
                    "Documentación",
                  ].map((item) => (
                    <div
                      key={item}
                      style={{
                        padding: 12,
                        background: "#ffffff",
                        borderRadius: 9,
                        marginTop: 10,
                        border: "1px solid #e2e8f0",
                        fontSize: 12,
                      }}
                    >
                      {item}
                    </div>
                  ))}

                  <div
                    style={{
                      marginTop: 16,
                      padding: 10,
                      borderRadius: 8,
                      background: datos.color_principal,
                      color: contraste(datos.color_principal),
                      fontSize: 12,
                      textAlign: "center",
                    }}
                  >
                    Ver detalle
                  </div>
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              style={{
                marginTop: 20,
                padding: 14,
                borderRadius: 10,
                background: "#fef2f2",
                color: "#b91c1c",
              }}
            >
              {error}
            </div>
          )}

          {mensaje && (
            <div
              role="status"
              style={{
                marginTop: 20,
                padding: 14,
                borderRadius: 10,
                background: "#f0fdf4",
                color: "#166534",
              }}
            >
              {mensaje}
            </div>
          )}

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              borderTop: "1px solid #e2e8f0",
              marginTop: 24,
              paddingTop: 20,
            }}
          >
            <button
              type="button"
              className="btn"
              onClick={restablecer}
              style={{
                background: "#e2e8f0",
                color: "#334155",
              }}
            >
              Restablecer diseño
            </button>

            <button
              type="submit"
              className="btn"
              disabled={guardando}
            >
              {guardando
                ? "Guardando..."
                : "Guardar identidad visual"}
            </button>
          </div>

          {actualizado && (
            <p
              style={{
                fontSize: 12,
                color: "#64748b",
                marginTop: 16,
              }}
            >
              Última actualización:{" "}
              {new Date(actualizado).toLocaleString(
                "es-AR",
                {
                  timeZone:
                    "America/Argentina/Buenos_Aires",
                }
              )}
            </p>
          )}
        </fieldset>
      </form>
    </section>
  );
}
