
"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import { Nav } from "@/components/Nav";
import AutorizacionesUsuario from "@/components/AutorizacionesUsuario";
import SeguridadCredenciales from "@/components/SeguridadCredenciales";
import { createClient } from "@/lib/supabase";

type Rol =
  | "dueno"
  | "administrador"
  | "tecnico"
  | "consulta";

type Perfil = {
  id: string;
  nombre: string | null;
  apellido: string | null;
  telefono: string | null;
  role: Rol;
  activo: boolean;
};

const CAMPOS =
  "id, nombre, apellido, telefono, role, activo";

const ROLES: Record<Rol, string> = {
  dueno: "Superadministrador",
  administrador: "Administrador",
  tecnico: "Técnico",
  consulta: "Consulta",
};

function nombreCompleto(usuario: Perfil) {
  return (
    `${usuario.nombre ?? ""} ${usuario.apellido ?? ""}`.trim() ||
    "Sin nombre"
  );
}

function puedeAdministrar(perfil: Perfil) {
  return (
    perfil.activo &&
    ["dueno", "administrador"].includes(perfil.role)
  );
}

function puedeEditar(gestor: Perfil, destino: Perfil) {
  if (!puedeAdministrar(gestor)) return false;

  if (gestor.role === "dueno") return true;

  return (
    gestor.id !== destino.id &&
    ["tecnico", "consulta"].includes(destino.role)
  );
}

function descripcionRol(rol: Rol) {
  switch (rol) {
    case "dueno":
      return "Acceso integral a la aplicación, configuración institucional y administración de usuarios.";

    case "administrador":
      return "Gestión administrativa general, administración de usuarios operativos y otorgamiento de autorizaciones.";

    case "tecnico":
      return "Intervención operativa exclusivamente sobre clientes y establecimientos autorizados, según las políticas de seguridad aplicables.";

    case "consulta":
      return "Acceso de solo lectura a la información expresamente autorizada.";

    default:
      return "";
  }
}

export default function UsuarioDetallePage() {
  const params = useParams();
  const router = useRouter();

  const usuarioId = params.id as string;

  const [usuario, setUsuario] =
    useState<Perfil | null>(null);

  const [miPerfil, setMiPerfil] =
    useState<Perfil | null>(null);

  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [telefono, setTelefono] = useState("");
  const [role, setRole] = useState<Rol>("consulta");
