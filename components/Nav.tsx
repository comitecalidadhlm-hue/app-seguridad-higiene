"use client";

import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import Link from "next/link";

import {
  usePathname,
  useRouter,
} from "next/navigation";

import { createClient } from "@/lib/supabase";

import {
  useIdentidad,
} from "@/components/IdentidadProvider";

type UserRole =
  | "dueno"
  | "administrador"
  | "tecnico"
  | "consulta";

type Perfil = {
  nombre: string | null;
  apellido: string | null;
  role: UserRole;
  activo: boolean;
};

type Credencial = {
  cambio_obligatorio: boolean;
  contraseña_provisoria_vence_en: string | null;
  operacion_en_curso: boolean;
};

export function Nav() {
  const router = useRouter();
  const pathname = usePathname();

  const identidad = useIdentidad();

  const [supabase] = useState(
    () => createClient()
  );

  const [logoError, setLogoError] =
    useState(false);

  const [cerrandoSesion, setCerrandoSesion] =
    useState(false);

  const [perfil, setPerfil] =
    useState<Perfil | null>(null);

  const [cargandoPerfil, setCargandoPerfil] =
    useState(true);

  const [rutaValidada, setRutaValidada] =
    useState<string | null>(null);

  const [mensajeSeguridad, setMensajeSeguridad] =
    useState("");

  useEffect(() => {
    setLogoError(false);
  }, [identidad.logo_url]);

  useEffect(() => {
    let activo = true;
    let revision = 0;

    async function verificarSesion() {
      const revisionActual = ++revision;

      function vigente() {
        return (
          activo &&
          revisionActual === revision
        );
      }

      setRutaValidada(null);
      setCargandoPerfil(true);
      setMensajeSeguridad("");

      async function bloquearSesion(
        mensaje: string
      ) {
        if (!vigente()) return;

        setPerfil(null);
        setRutaValidada(null);
        setMensajeSeguridad(mensaje);

        try {
          await supabase.auth.signOut({
            scope: "local",
          });
        } catch (error) {
          console.error(
            "Error al invalidar sesión:",
            error
          );
        }

        if (vigente()) {
          router.replace("/login");
          router.refresh();
        }
      }

      try {
        // 1. Verificar usuario autenticado.

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!vigente()) return;

        if (userError || !user) {
          await bloquearSesion(
            "La sesión no está disponible."
          );
          return;
        }

        // 2. Verificar estado de credenciales.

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
          await bloquearSesion(
            "No se pudo verificar la seguridad de la cuenta."
          );
          return;
        }

        const credencial =
          credencialData as Credencial | null;

        // 3. Controlar operaciones pendientes.

        if (credencial?.operacion_en_curso) {
          await bloquearSesion(
            "Existe una operación de seguridad pendiente."
          );
          return;
        }

        // 4. Controlar cambio obligatorio.

        if (credencial?.cambio_obligatorio) {
          setPerfil(null);

          const fecha =
            credencial.contraseña_provisoria_vence_en;

          const vencimiento = fecha
            ? new Date(fecha).getTime()
            : NaN;

          if (
            !Number.isFinite(vencimiento) ||
            vencimiento <= Date.now()
          ) {
            await bloquearSesion(
              "La contraseña provisoria venció."
            );
            return;
          }

          setMensajeSeguridad(
            "Debés actualizar tu contraseña."
          );

          router.replace("/cambiar-password");
          router.refresh();

          return;
        }

        // 5. Verificar habilitación en Supabase.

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
          await bloquearSesion(
            "La sesión ya no está habilitada."
          );
          return;
        }

        // 6. Recuperar perfil autorizado.

        const {
          data: perfilData,
          error: perfilError,
        } = await supabase
          .from("profiles")
          .select(`
            nombre,
            apellido,
            role,
            activo
          `)
          .eq("id", user.id)
          .single();

        if (!vigente()) return;

        if (
          perfilError ||
          !perfilData ||
          perfilData.activo !== true
        ) {
          await bloquearSesion(
            "El perfil no está habilitado."
          );
          return;
        }

        const rolesValidos: UserRole[] = [
          "dueno",
          "administrador",
          "tecnico",
          "consulta",
        ];

        if (
          !rolesValidos.includes(
            perfilData.role as UserRole
          )
        ) {
          await bloquearSesion(
            "El rol del usuario no es válido."
          );
          return;
        }

        // 7. Habilitar navegación.

        setPerfil({
          nombre: perfilData.nombre ?? null,
          apellido: perfilData.apellido ?? null,
          role: perfilData.role as UserRole,
          activo: true,
        });

        setRutaValidada(pathname);

      } catch (error) {
        console.error(
          "Error al verificar sesión:",
          error
        );

        if (vigente()) {
          await bloquearSesion(
            "No se pudo validar la sesión."
          );
        }

      } finally {
        if (vigente()) {
          setCargandoPerfil(false);
        }
      }
    }

    void verificarSesion();

    // Revalidar al regresar a la aplicación.

    function verificarVisibilidad() {
      if (
        document.visibilityState === "visible"
      ) {
        void verificarSesion();
      }
    }

    function verificarFoco() {
      void verificarSesion();
    }

    document.addEventListener(
      "visibilitychange",
      verificarVisibilidad
    );

    window.addEventListener(
      "focus",
      verificarFoco
    );

    return () => {
      activo = false;
      revision++;

      document.removeEventListener(
        "visibilitychange",
        verificarVisibilidad
      );

      window.removeEventListener(
        "focus",
        verificarFoco
      );
    };

  }, [pathname, router, supabase]);

  async function cerrarSesion() {
    if (cerrandoSesion) return;

    setCerrandoSesion(true);

    try {
      const { error } =
        await supabase.auth.signOut();

      if (error) throw error;

      setRutaValidada(null);
      setPerfil(null);

      router.replace("/login");
      router.refresh();

    } catch (error) {
      console.error(
        "Error al cerrar sesión:",
        error
      );

      alert(
        "No se pudo cerrar la sesión."
      );

      setCerrandoSesion(false);
    }
  }

  const accesoHabilitado =
    rutaValidada === pathname &&
    !cargandoPerfil &&
    perfil !== null &&
    !cerrandoSesion;

  const rol = perfil?.role ?? null;

  const puedeGestionarUsuarios =
    rol === "dueno" ||
    rol === "administrador";

  const puedeVerConfiguracion =
    rol === "dueno";

  const nombreCompleto = perfil
    ? [
        perfil.nombre,
        perfil.apellido,
      ]
        .filter(Boolean)
        .join(" ")
    : "";

  const iniciales = nombreCompleto
    ? nombreCompleto
        .split(/\s+/)
        .map((parte) =>
          parte.charAt(0).toUpperCase()
        )
        .join("")
        .slice(0, 2)
    : "SH";

  const nombreMarca =
    identidad.nombre_comercial ||
    "Seguridad e Higiene";

  const inicialesMarca =
    nombreMarca
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((parte) =>
        parte.charAt(0).toUpperCase()
      )
      .join("") || "SH";

  const mostrarLogo =
    identidad.logo_url && !logoError;

  return (
    <aside className="sidebar">

      {/* MARCA INSTITUCIONAL */}

      <div className="sidebar-brand">

        <div
          className={
            mostrarLogo
              ? "sidebar-logo sidebar-logo-image"
              : "sidebar-logo"
          }
        >
          {mostrarLogo ? (
            <img
              src={identidad.logo_url!}
              alt="Logotipo institucional"
              onError={() => setLogoError(true)}
            />
          ) : (
            inicialesMarca
          )}
        </div>

        <div className="sidebar-brand-text">
          <strong title={nombreMarca}>
            {nombreMarca}
          </strong>

          <span>
            Gestión integral
          </span>
        </div>

      </div>

      {/* MENÚ PRINCIPAL */}

      <nav
        className="sidebar-menu"
        aria-label="Menú principal"
        aria-busy={cargandoPerfil}
      >

        {accesoHabilitado ? (
          <>

            <NavItem
              href="/dashboard"
              pathname={pathname}
              icon="⌂"
            >
              Inicio
            </NavItem>

            <NavItem
              href="/clientes"
              pathname={pathname}
              icon="▦"
            >
              Clientes
            </NavItem>

            {puedeGestionarUsuarios && (
              <NavItem
                href="/usuarios"
                pathname={pathname}
                icon="♙"
              >
                Usuarios
              </NavItem>
            )}

            {puedeVerConfiguracion && (
              <NavItem
                href="/configuracion"
                pathname={pathname}
                icon="⚙"
              >
                Configuración
              </NavItem>
            )}

          </>
        ) : (
          <div
            role="status"
            style={{
              padding: "14px 12px",
              fontSize: 12,
              lineHeight: 1.6,
              opacity: 0.8,
            }}
          >
            {mensajeSeguridad ||
              "Verificando sesión..."}
          </div>
        )}

      </nav>

      <div className="sidebar-spacer" />

      {/* USUARIO */}

      <div className="sidebar-user">

        <div className="sidebar-avatar">
          {accesoHabilitado
            ? iniciales
            : "SH"}
        </div>

        <div className="sidebar-user-data">

          <strong>
            {accesoHabilitado
              ? nombreCompleto || "Usuario"
              : "Verificando acceso..."}
          </strong>

          {accesoHabilitado && rol && (
            <span>
              {nombreRol(rol)}
            </span>
          )}

        </div>

      </div>

      {/* CAMBIO VOLUNTARIO DE CONTRASEÑA */}

      {accesoHabilitado && (
        <Link
          href="/cambiar-password"
          className="sidebar-item"
          title="Cambiar mi contraseña"
          style={{
            fontSize: 12,
            marginBottom: 6,
          }}
        >
          <span
            className="sidebar-item-icon"
            aria-hidden="true"
          >
            🔑
          </span>

          <span>
            Cambiar contraseña
          </span>
        </Link>
      )}

      {/* CERRAR SESIÓN */}

      <button
        type="button"
        className="sidebar-logout"
        onClick={cerrarSesion}
        disabled={cerrandoSesion}
        aria-label="Cerrar sesión"
        title="Cerrar sesión"
      >
        <span>↪</span>

        <span>
          {cerrandoSesion
            ? "Saliendo..."
            : "Cerrar sesión"}
        </span>
      </button>

    </aside>
  );
}

function NavItem({
  href,
  pathname,
  icon,
  children,
}: {
  href: string;
  pathname: string;
  icon: string;
  children: ReactNode;
}) {
  const activo =
    pathname === href ||
    pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      title={
        typeof children === "string"
          ? children
          : undefined
      }
      aria-current={
        activo ? "page" : undefined
      }
      className={
        activo
          ? "sidebar-item sidebar-item-active"
          : "sidebar-item"
      }
    >
      <span
        className="sidebar-item-icon"
        aria-hidden="true"
      >
        {icon}
      </span>

      <span>
        {children}
      </span>
    </Link>
  );
}

function nombreRol(rol: UserRole) {
  switch (rol) {
    case "dueno":
      return "Superadministrador";

    case "administrador":
      return "Administrador";

    case "tecnico":
      return "Técnico";

    case "consulta":
      return "Consulta";

    default:
      return "";
  }
}
