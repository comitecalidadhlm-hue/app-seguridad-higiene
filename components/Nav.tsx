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

  const [cerrandoSesion, setCerrandoSesion] =
    useState(false);

  const [perfil, setPerfil] =
    useState<Perfil | null>(null);

  const [cargandoPerfil, setCargandoPerfil] =
    useState(true);

  useEffect(() => {
    async function cargarPerfil() {
      const supabase = createClient();

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        console.error(
          "Error al obtener usuario:",
          userError
        );

        setCargandoPerfil(false);
        return;
      }

      if (!user) {
        setCargandoPerfil(false);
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

      if (perfilError) {
        console.error(
          "Error al cargar perfil:",
          perfilError
        );

        setCargandoPerfil(false);
        return;
      }

      setPerfil({
        nombre: perfilData.nombre ?? null,
        apellido: perfilData.apellido ?? null,
        role: perfilData.role as UserRole,
      });

      setCargandoPerfil(false);
    }

    cargarPerfil();
  }, []);

  async function cerrarSesion() {
    if (cerrandoSesion) {
      return;
    }

    setCerrandoSesion(true);

    const supabase = createClient();

    const { error } =
      await supabase.auth.signOut();

    if (error) {
      console.error(
        "Error al cerrar sesión:",
        error
      );

      alert(
        "No se pudo cerrar la sesión."
      );

      setCerrandoSesion(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  const rol =
    perfil?.role ?? null;

  const puedeGestionarUsuarios =
    rol === "dueno" ||
    rol === "administrador";

  const puedeVerConfiguracion =
    rol === "dueno";

  const nombreCompleto =
    perfil
      ? [
          perfil.nombre,
          perfil.apellido,
        ]
          .filter(Boolean)
          .join(" ")
      : "";

  const iniciales =
    nombreCompleto
      ? nombreCompleto
          .split(" ")
          .map((parte) =>
            parte
              .charAt(0)
              .toUpperCase()
          )
          .join("")
          .slice(0, 2)
      : "SH";

  return (
    <aside className="sidebar">
      {/* MARCA */}

      <div className="sidebar-brand">
        <div className="sidebar-logo">
          SH
        </div>

        <div className="sidebar-brand-text">
          <strong>
            Seguridad
          </strong>

          <span>
            e Higiene
          </span>
        </div>
      </div>

      {/* MENÚ */}

      <nav className="sidebar-menu">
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
              : nombreCompleto ||
                "Usuario"}
          </strong>

          {!cargandoPerfil &&
            rol && (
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
      >
        <span>
          ↪
        </span>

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
    pathname.startsWith(
      `${href}/`
    );

  return (
    <Link
      href={href}
      className={
        activo
          ? "sidebar-item sidebar-item-active"
          : "sidebar-item"
      }
    >
      <span className="sidebar-item-icon">
        {icon}
      </span>

      <span>
        {children}
      </span>
    </Link>
  );
}

function nombreRol(
  rol: UserRole
) {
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