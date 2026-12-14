import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  validarSesion,
  ErrorSeguridad,
  type Rol,
} from "@/lib/seguridad-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type CrearUsuarioBody = {
  nombre?: string;
  apellido?: string;
  telefono?: string;
  email?: string;
  password?: string;
  role?: Rol;
};

function responderError(
  error: string,
  status: number
) {
  return NextResponse.json(
    { error },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function POST(
  request: NextRequest
) {
  try {
    const {
      perfil: actor,
      supabaseAdmin,
    } = await validarSesion(request);

    if (
      actor.role !== "dueno" &&
      actor.role !== "administrador"
    ) {
      return responderError(
        "No tenés permisos para crear usuarios.",
        403
      );
    }

    const body: CrearUsuarioBody | null =
      await request.json().catch(() => null);

    if (!body || typeof body !== "object") {
      return responderError(
        "Solicitud inválida.",
        400
      );
    }

    const nombre =
      typeof body.nombre === "string"
        ? body.nombre.trim()
        : "";

    const apellido =
      typeof body.apellido === "string"
        ? body.apellido.trim()
        : "";

    const telefono =
      typeof body.telefono === "string"
        ? body.telefono.trim()
        : "";

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const password =
      typeof body.password === "string"
        ? body.password
        : "";

    const role = body.role;

    const rolesValidos: Rol[] = [
      "dueno",
      "administrador",
      "tecnico",
      "consulta",
    ];

    if (!nombre || nombre.length > 150) {
      return responderError(
        "Ingresá un nombre válido.",
        400
      );
    }

    if (
      apellido.length > 150 ||
      telefono.length > 50
    ) {
      return responderError(
        "Los datos personales superan la longitud permitida.",
        400
      );
    }

    if (
      !email ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return responderError(
        "Ingresá un correo electrónico válido.",
        400
      );
    }

    if (
      password.length < 8 ||
      password.length > 64
    ) {
      return responderError(
        "La contraseña debe tener entre 8 y 64 caracteres.",
        400
      );
    }

    if (!role || !rolesValidos.includes(role)) {
      return responderError(
        "El rol seleccionado no es válido.",
        400
      );
    }

    if (
      actor.role === "administrador" &&
      role !== "tecnico" &&
      role !== "consulta"
    ) {
      return responderError(
        "No estás autorizado a crear usuarios con ese rol.",
        403
      );
    }

    // Revalidar la sesión y los permisos
    // antes de crear la cuenta.

    const {
      perfil: actorActual,
    } = await validarSesion(request);

    if (
      actorActual.role !== "dueno" &&
      actorActual.role !== "administrador"
    ) {
      return responderError(
        "Tus permisos administrativos cambiaron.",
        403
      );
    }

    if (
      actorActual.role === "administrador" &&
      role !== "tecnico" &&
      role !== "consulta"
    ) {
      return responderError(
        "No estás autorizado a asignar ese rol.",
        403
      );
    }

    // Crear usuario en Supabase Auth.

    const {
      data: usuarioData,
      error: usuarioError,
    } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        nombre,
        apellido: apellido || null,
      },
    });

    if (usuarioError || !usuarioData.user) {
      const mensaje =
        usuarioError?.message?.toLowerCase() || "";

      if (
        mensaje.includes("already") ||
        mensaje.includes("registered") ||
        mensaje.includes("exists")
      ) {
        return responderError(
          "Ya existe un usuario registrado con ese correo.",
          409
        );
      }

      return responderError(
        "No se pudo crear la cuenta de usuario.",
        400
      );
    }

    const nuevoUsuario = usuarioData.user;

    async function revertirCreacion() {
      const { error } =
        await supabaseAdmin.auth.admin.deleteUser(
          nuevoUsuario.id
        );

      if (error) {
        console.error(
          "No se pudo revertir la creación del usuario:",
          nuevoUsuario.id
        );

        return false;
      }

      return true;
    }

    // Crear inicialmente el perfil inactivo.
    // Se habilitará al completar la configuración.

    const {
      error: perfilError,
    } = await supabaseAdmin
      .from("profiles")
      .upsert(
        {
          id: nuevoUsuario.id,
          nombre,
          apellido: apellido || null,
          telefono: telefono || null,
          role,
          activo: false,
        },
        {
          onConflict: "id",
        }
      );

    if (perfilError) {
      const revertido =
        await revertirCreacion();

      return responderError(
        revertido
          ? "No se pudo crear el perfil del usuario."
          : "La creación quedó incompleta. Se requiere revisión administrativa.",
        500
      );
    }

    // Inicializar el registro de seguridad
    // de las credenciales del nuevo usuario.

    const {
      error: seguridadError,
    } = await supabaseAdmin
      .from("seguridad_credenciales")
      .insert({
        usuario_id: nuevoUsuario.id,
        cambio_obligatorio: false,
        operacion_en_curso: false,
        actualizado_en:
          new Date().toISOString(),
      });

    if (seguridadError) {
      const revertido =
        await revertirCreacion();

      return responderError(
        revertido
          ? "No se pudo inicializar la seguridad del usuario."
          : "La cuenta quedó inactiva. Se requiere revisión administrativa.",
        500
      );
    }

    // Habilitar el perfil una vez completada
    // la configuración de seguridad.

    const {
      data: perfil,
      error: activacionError,
    } = await supabaseAdmin
      .from("profiles")
      .update({
        activo: true,
      })
      .eq("id", nuevoUsuario.id)
      .eq("activo", false)
      .select(
        "id, nombre, apellido, telefono, role, activo"
      )
      .single();

    if (activacionError || !perfil) {
      const revertido =
        await revertirCreacion();

      return responderError(
        revertido
          ? "No se pudo habilitar el perfil."
          : "La creación quedó incompleta. Se requiere revisión administrativa.",
        500
      );
    }

    return NextResponse.json(
      {
        ok: true,
        usuario: {
          id: nuevoUsuario.id,
          email: nuevoUsuario.email,
          perfil,
        },
      },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );

  } catch (error) {
    if (error instanceof ErrorSeguridad) {
      return responderError(
        error.message,
        error.status
      );
    }

    return responderError(
      "No se pudo completar la creación del usuario.",
      500
    );
  }
}
