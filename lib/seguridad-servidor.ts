import { createClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";

export type Rol =
  | "dueno"
  | "administrador"
  | "tecnico"
  | "consulta";

export type PerfilSeguridad = {
  id: string;
  role: Rol;
  activo: boolean;
};

export class ErrorSeguridad extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ErrorSeguridad";
    this.status = status;
  }
}

export function obtenerClientesSupabase() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !publishableKey || !serviceRoleKey) {
    throw new ErrorSeguridad(
      "Configuración del servidor incompleta.",
      500
    );
  }

  const opciones = {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  };

  const supabaseAuth = createClient(
    url,
    publishableKey,
    opciones
  );

  const supabaseAdmin = createClient(
    url,
    serviceRoleKey,
    opciones
  );

  return {
    supabaseAuth,
    supabaseAdmin,
  };
}

export async function validarSesion(
  request: NextRequest,
  permitirCambioPendiente = false
) {
  const authorization =
    request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    throw new ErrorSeguridad(
      "No se recibió una sesión válida.",
      401
    );
  }

  const token = authorization
    .substring(7)
    .trim();

  if (!token) {
    throw new ErrorSeguridad(
      "Token inválido.",
      401
    );
  }

  const {
    supabaseAuth,
    supabaseAdmin,
  } = obtenerClientesSupabase();

  const {
    data,
    error,
  } = await supabaseAuth.auth.getUser(token);

  if (error || !data.user) {
    throw new ErrorSeguridad(
      "La sesión no es válida o expiró.",
      401
    );
  }

  const usuario = data.user;

  const {
    data: perfil,
    error: perfilError,
  } = await supabaseAdmin
    .from("profiles")
    .select("id, role, activo")
    .eq("id", usuario.id)
    .single();

  if (perfilError || !perfil) {
    throw new ErrorSeguridad(
      "No se pudo validar el perfil.",
      403
    );
  }

  if (perfil.activo !== true) {
    throw new ErrorSeguridad(
      "El usuario se encuentra inactivo.",
      403
    );
  }

  const rolesValidos: Rol[] = [
    "dueno",
    "administrador",
    "tecnico",
    "consulta",
  ];

  if (!rolesValidos.includes(perfil.role as Rol)) {
    throw new ErrorSeguridad(
      "El rol del usuario no es válido.",
      403
    );
  }

  const {
    data: credenciales,
    error: credencialesError,
  } = await supabaseAdmin
    .from("seguridad_credenciales")
    .select("*")
    .eq("usuario_id", usuario.id)
    .maybeSingle();

  if (credencialesError) {
    throw new ErrorSeguridad(
      "No se pudo verificar el estado de las credenciales.",
      500
    );
  }

  if (credenciales?.operacion_en_curso) {
    throw new ErrorSeguridad(
      "Existe una operación de seguridad en curso.",
      409
    );
  }

  const cambioObligatorio =
    credenciales?.cambio_obligatorio === true;

  if (cambioObligatorio) {
    const vencimiento =
      credenciales.contraseña_provisoria_vence_en;

    const fechaVencimiento = vencimiento
      ? new Date(vencimiento).getTime()
      : NaN;

    if (
      !Number.isFinite(fechaVencimiento) ||
      fechaVencimiento <= Date.now()
    ) {
      throw new ErrorSeguridad(
        "La contraseña provisoria venció. Solicitá una nueva.",
        403
      );
    }

    if (!permitirCambioPendiente) {
      throw new ErrorSeguridad(
        "Debés cambiar tu contraseña antes de continuar.",
        403
      );
    }
  }

  // Verificar las restricciones de seguridad
  // utilizando el token real del usuario.

  if (!cambioObligatorio) {
    const supabaseUsuario = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      }
    );

    const {
      data: habilitado,
      error: validacionError,
    } = await supabaseUsuario.rpc(
      "credenciales_habilitadas"
    );

    if (validacionError) {
      throw new ErrorSeguridad(
        "No se pudo verificar la seguridad de la sesión.",
        500
      );
    }

    if (habilitado !== true) {
      throw new ErrorSeguridad(
        "La sesión ya no está habilitada. Ingresá nuevamente.",
        401
      );
    }
  }

  return {
    usuario,
    perfil: perfil as PerfilSeguridad,
    credenciales,
    token,
    supabaseAuth,
    supabaseAdmin,
  };
}

export function puedeRestablecerPassword(
  actor: PerfilSeguridad,
  destino: PerfilSeguridad
): boolean {
  if (!actor.activo || !destino.activo) {
    return false;
  }

  if (actor.id === destino.id) {
    return false;
  }

  if (destino.role === "dueno") {
    return false;
  }

  if (actor.role === "dueno") {
    return [
      "administrador",
      "tecnico",
      "consulta",
    ].includes(destino.role);
  }

  if (actor.role === "administrador") {
    return [
      "tecnico",
      "consulta",
    ].includes(destino.role);
  }

  return false;
}
