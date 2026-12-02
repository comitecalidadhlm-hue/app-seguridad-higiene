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
};

export function Nav() {
  const router = useRouter();
  const pathname = usePathname();

  const identidad = useIdentidad();

  const [logoError, setLogoError] =
    useState(false);

  const [cerrandoSesion, setCerrandoSesion] =
    useState(false);

  const [perfil, setPerfil] =
    useState<Perfil | null>(null);

  const [cargandoPerfil, setCargandoPerfil] =
    useState(true);

  useEffect(() => {
    setLogoError(false);
  }, [identidad.logo_url]);

  useEffect(() => {
    let activo = true;

    async function cargarPerfil() {
      try {
        const supabase = createClient();

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!activo) return;

        if (userError || !user) {
          return;
        }

        const {
          data: perfilData,
          error: perfilError,
        } = await supabase
          .from("profiles")
          .select(`
            nombre,
            apellido,
            role
          `)
          .eq("id", user.id)
          .single();

        if (!activo) return;

        if (perfilError || !perfilData) {
          console.error(
            "Error al cargar perfil:",
            perfilError
          );
          return;
        }

        setPerfil({
          nombre: perfilData.nombre ?? null,
          apellido: perfilData.apellido ?? null,
          role: perfilData.role as UserRole,
        });
      } catch (error) {
        console.error(error);
      } finally {
        if (activo) {
          setCargandoPerfil(false);
        }
      }
    }

    void cargarPerfil();

    return () => {
      activo = false;
    };
  }, []);

  async function cerrarSesion() {
    if (cerrandoSesion) return;

    setCerrandoSesion(true);

    try {
      const supabase = createClient();

      const { error } =
        await supabase.auth.signOut();

      if (error) throw error;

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
      >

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

        {!cargandoPerfil &&
          puedeGestionarUsuarios && (
            <NavItem
              href="/usuarios"
              pathname={pathname}
              icon="♙"
            >
              Usuarios
            </NavItem>
          )}

        {!cargandoPerfil &&
          puedeVerConfiguracion && (
            <NavItem
              href="/configuracion"
              pathname={pathname}
              icon="⚙"
            >
              Configuración
            </NavItem>
          )}

      </nav>

      <div className="sidebar-spacer" />

      {/* USUARIO */}

      <div className="sidebar-user">

        <div className="sidebar-avatar">
          {iniciales}
        </div>

        <div className="sidebar-user-data">

          <strong>
            {cargandoPerfil
              ? "Cargando..."
              : nombreCompleto || "Usuario"}
          </strong>

          {!cargandoPerfil && rol && (
            <span>
              {nombreRol(rol)}
            </span>
          )}

        </div>

      </div>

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
