"use client";

import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  usePathname,
  useRouter,
} from "next/navigation";

import { createClient } from "@/lib/supabase";

type Credencial = {
  cambio_obligatorio: boolean;
  contraseña_provisoria_vence_en: string | null;
  operacion_en_curso: boolean;
};

export function ProteccionSesion({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [supabase] = useState(
    () => createClient()
  );

  const [rutaAutorizada, setRutaAutorizada] =
    useState<string | null>(null);

  const [mensaje, setMensaje] =
    useState("Verificando acceso...");

  const esRutaPublica =
    pathname === "/login";

  const esCambioPassword =
    pathname === "/cambiar-password";

  useEffect(() => {
    let activo = true;
    let revision = 0;

    let temporizador:
      ReturnType<typeof setTimeout> | null =
      null;

    setRutaAutorizada(null);

    if (esRutaPublica) {
      return;
    }

    async function verificarSesion() {
      if (!activo) return;

      const revisionActual = ++revision;

      function vigente() {
        return (
          activo &&
          revisionActual === revision
        );
      }

      setRutaAutorizada(null);
      setMensaje("Verificando acceso...");

      async function volverAlLogin(
        motivo: string
      ) {
        if (!vigente()) return;

        setRutaAutorizada(null);
        setMensaje(motivo);

        try {
          await supabase.auth.signOut({
            scope: "local",
          });
        } catch (error) {
          console.error(
            "Error al cerrar sesión:",
            error
          );
        }

        if (activo) {
          router.replace("/login");
          router.refresh();
        }
      }

      try {
        // 1. Verificar identidad.

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!vigente()) return;

        if (userError || !user) {
          await volverAlLogin(
            "La sesión no está disponible."
          );
          return;
        }

        // 2. Consultar credenciales.

        const {
          data: credencialData,
          error: credencialError,
        } = await supabase
          .from("seguridad_credenciales")
          .select("*")
          .eq("usuario_id", user.id)
          .maybeSingle();

        if (!vigente()) return;

        if (credencialError) {
          await volverAlLogin(
            "No se pudo verificar la seguridad de la cuenta."
          );
          return;
        }

        const credencial =
          credencialData as Credencial | null;

        // 3. Permitir que la pantalla de
        // cambio gestione su propia operación.

        if (esCambioPassword) {
          setRutaAutorizada(pathname);
          return;
        }

        // 4. Bloquear operaciones pendientes.

        if (credencial?.operacion_en_curso) {
          await volverAlLogin(
            "Existe una operación de seguridad pendiente."
          );
          return;
        }

        // 5. Controlar cambio obligatorio.

        if (credencial?.cambio_obligatorio) {
          const fecha =
            credencial.contraseña_provisoria_vence_en;

          const vencimiento = fecha
            ? new Date(fecha).getTime()
            : NaN;

          if (
            !Number.isFinite(vencimiento) ||
            vencimiento <= Date.now()
          ) {
            await volverAlLogin(
              "La contraseña provisoria venció."
            );
            return;
          }

          setMensaje(
            "Debés actualizar tu contraseña."
          );

          router.replace("/cambiar-password");
          router.refresh();

          return;
        }

        // 6. Validación central en Supabase.

        const {
          data: habilitado,
          error: habilitacionError,
        } = await supabase.rpc(
          "credenciales_habilitadas"
        );

        if (!vigente()) return;

        if (
          habilitacionError ||
          habilitado !== true
        ) {
          await volverAlLogin(
            "La sesión ya no está habilitada."
          );
          return;
        }

        // 7. Autorizar página solicitada.

        setRutaAutorizada(pathname);

      } catch (error) {
        console.error(
          "Error de protección de sesión:",
          error
        );

        if (vigente()) {
          await volverAlLogin(
            "No se pudo verificar la sesión."
          );
        }
      }
    }

    function programarVerificacion() {
      if (!activo) return;

      if (temporizador !== null) {
        clearTimeout(temporizador);
      }

      temporizador = setTimeout(() => {
        temporizador = null;
        void verificarSesion();
      }, 100);
    }

    function verificarVisibilidad() {
      if (
        document.visibilityState === "visible"
      ) {
        programarVerificacion();
      }
    }

    void verificarSesion();

    // Revalidar al regresar a la aplicación.

    if (!esCambioPassword) {
      window.addEventListener(
        "focus",
        programarVerificacion
      );

      document.addEventListener(
        "visibilitychange",
        verificarVisibilidad
      );
    }

    // Detectar modificaciones de autenticación.

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (evento) => {
        if (!activo) return;

        if (evento === "SIGNED_OUT") {
          revision++;
          setRutaAutorizada(null);
          router.replace("/login");
          return;
        }

        if (
          !esCambioPassword &&
          (
            evento === "SIGNED_IN" ||
            evento === "TOKEN_REFRESHED" ||
            evento === "USER_UPDATED"
          )
        ) {
          programarVerificacion();
        }
      }
    );

    return () => {
      activo = false;
      revision++;

      if (temporizador !== null) {
        clearTimeout(temporizador);
      }

      subscription.unsubscribe();

      window.removeEventListener(
        "focus",
        programarVerificacion
      );

      document.removeEventListener(
        "visibilitychange",
        verificarVisibilidad
      );
    };

  }, [
    pathname,
    router,
    supabase,
    esRutaPublica,
    esCambioPassword,
  ]);

  // El inicio de sesión permanece accesible.

  if (esRutaPublica) {
    return <>{children}</>;
  }

  // No montar el contenido protegido
  // hasta finalizar la validación.

  if (rutaAutorizada !== pathname) {
    return (
      <main
        aria-busy="true"
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f1f5f9",
          padding: 20,
          boxSizing: "border-box",
        }}
      >
        <section
          role="status"
          style={{
            width: "100%",
            maxWidth: 360,
            padding: 28,
            borderRadius: 14,
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            textAlign: "center",
            boxSizing: "border-box",
          }}
        >
          <div
            aria-hidden="true"
            style={{
              fontSize: 28,
              marginBottom: 12,
            }}
          >
            🔒
          </div>

          <strong
            style={{
              display: "block",
              color: "#1e293b",
              fontSize: 16,
            }}
          >
            Seguridad e Higiene
          </strong>

          <p
            style={{
              color: "#64748b",
              fontSize: 13,
              lineHeight: 1.6,
              marginBottom: 0,
            }}
          >
            {mensaje}
          </p>
        </section>
      </main>
    );
  }

  return <>{children}</>;
}
