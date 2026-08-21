"use client";

import {
  useEffect,
  useState,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase";

type UserRole =
  | "dueno"
  | "administrador"
  | "tecnico"
  | "consulta";

export function Nav() {
  const router = useRouter();

  const [cerrandoSesion, setCerrandoSesion] =
    useState(false);

  const [rol, setRol] =
    useState<UserRole | null>(null);

  const [cargandoRol, setCargandoRol] =
    useState(true);

  useEffect(() => {
    async function cargarRol() {
      const supabase = createClient();

      const {
        data: {
          user,
        },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        console.error(
          "Error al obtener usuario:",
          userError
        );

        setCargandoRol(false);
        return;
      }

      if (!user) {
        setCargandoRol(false);
        return;
      }

      const {
        data: perfil,
        error: perfilError,
      } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (perfilError) {
        console.error(
          "Error al cargar rol:",
          perfilError
        );

        setCargandoRol(false);
        return;
      }

      setRol(
        perfil.role as UserRole
      );

      setCargandoRol(false);
    }

    cargarRol();
  }, []);

  async function cerrarSesion() {
    if (cerrandoSesion) {
      return;
    }

    setCerrandoSesion(true);

    const supabase = createClient();

    const {
      error,
    } = await supabase.auth.signOut();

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

  const puedeGestionarUsuarios =
    rol === "dueno" ||
    rol === "administrador";

  const puedeVerConfiguracion =
    rol === "dueno";

  return (
    <nav
      style={{
        display: "flex",
        alignItems: "center",
        gap: 20,
        padding: "16px 24px",
        borderBottom:
          "1px solid #e5e7eb",
        backgroundColor:
          "#ffffff",
      }}
    >
      <strong
        style={{
          marginRight: 10,
          whiteSpace:
            "nowrap",
        }}
      >
        Seguridad e Higiene
      </strong>

      <Link href="/dashboard">
        Inicio
      </Link>

      <Link href="/clientes">
        Clientes
      </Link>

      {!cargandoRol &&
        puedeGestionarUsuarios && (
          <Link href="/usuarios">
            Usuarios
          </Link>
        )}

      {!cargandoRol &&
        puedeVerConfiguracion && (
          <Link href="/configuracion">
            Configuración
          </Link>
        )}

      <div
        style={{
          marginLeft: "auto",
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        {!cargandoRol &&
          rol && (
            <span
              style={{
                fontSize: 14,
                color:
                  "#6b7280",
                whiteSpace:
                  "nowrap",
              }}
            >
              {nombreRol(rol)}
            </span>
          )}

        <button
          type="button"
          className="btn"
          onClick={
            cerrarSesion
          }
          disabled={
            cerrandoSesion
          }
        >
          {cerrandoSesion
            ? "Saliendo..."
            : "Cerrar sesión"}
        </button>
      </div>
    </nav>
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