
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type Rol = "dueno" | "administrador" | "tecnico" | "consulta";

type CrearUsuarioBody = {
  nombre?: string;
  apellido?: string;
  telefono?: string;
  email?: string;
  password?: string;
  role?: Rol;
};

function responderError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: NextRequest) {
  try {
    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL;

    const publishableKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !publishableKey || !serviceRoleKey) {
      console.error("Configuración de Supabase incompleta.");

      return responderError(
        "La configuración del servidor está incompleta.",
        500
      );
    }

    // 1. Validar sesión

    const authorization =
      request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return responderError(
        "No se recibió una sesión válida.",
        401
      );
    }

    const accessToken = authorization.substring(7).trim();

    if (!accessToken) {
      return responderError("Token inválido.", 401);
    }

    const supabaseAuth = createClient(
      supabaseUrl,
      publishableKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const {
      data: userData,
      error: userError,
    } = await supabaseAuth.auth.getUser(accessToken);

    if (userError || !userData.user) {
      return responderError(
        "La sesión no es válida o expiró.",
        401
      );
    }

    // 2. Cliente administrativo exclusivo del servidor

    const supabaseAdmin = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    // 3. Verificar perfil y estado

    const {
      data: perfilActual,
      error: perfilActualError,
    } = await supabaseAdmin
      .from("profiles")
      .select("id, role, activo")
      .eq("id", userData.user.id)
      .single();

    if (perfilActualError || !perfilActual) {
      return responderError(
        "No se pudo validar el perfil actual.",
        403
      );
    }

    if (!perfilActual.activo) {
      return responderError(
        "El usuario actual está inactivo.",
        403
      );
    }

    const rolActual = perfilActual.role as Rol;

    if (
      rolActual !== "dueno" &&
      rolActual !== "administrador"
    ) {
      return responderError(
        "No tenés permisos para crear usuarios.",
        403
      );
    }

    // 4. Validar formulario

    let body: CrearUsuarioBody;

    try {
      body = await request.json();

      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return responderError("Datos inválidos.", 400);
      }
    } catch {
      return responderError(
        "Los datos enviados no son válidos.",
        400
      );
    }

    const nombre = String(body.nombre ?? "").trim();
    const apellido = String(body.apellido ?? "").trim();
    const telefono = String(body.telefono ?? "").trim();

    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();

    const password =
      typeof body.password === "string"
        ? body.password
        : "";

    const role = body.role;

    if (!nombre) {
      return responderError(
        "El nombre es obligatorio.",
        400
      );
    }

    if (!email || !email.includes("@")) {
      return responderError(
        "El correo electrónico no es válido.",
        400
      );
    }

    if (password.length < 8) {
      return responderError(
        "La contraseña debe tener al menos 8 caracteres.",
        400
      );
    }

    const rolesValidos: Rol[] = [
      "dueno",
      "administrador",
      "tecnico",
      "consulta",
    ];

    if (!role || !rolesValidos.includes(role)) {
      return responderError(
        "El rol seleccionado no es válido.",
        400
      );
    }

    // 5. NUEVA MATRIZ DE SEGURIDAD
    // Administrador: solamente técnico y consulta.
    // Superadministrador: todos los roles.

    if (
      rolActual === "administrador" &&
      role !== "tecnico" &&
      role !== "consulta"
    ) {
      return responderError(
        "Un Administrador solo puede crear usuarios Técnicos o de Consulta.",
        403
      );
    }

    // 6. Crear cuenta en Supabase Auth

    const {
      data: usuarioCreado,
      error: usuarioCrearError,
    } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        nombre,
        apellido: apellido || null,
      },
    });

    if (usuarioCrearError || !usuarioCreado.user) {
      console.error(
        "Error creando usuario Auth:",
        usuarioCrearError
      );

      const detalle =
        usuarioCrearError?.message?.toLowerCase() ?? "";

      const duplicado =
        detalle.includes("already") ||
        detalle.includes("registered");

      return responderError(
        duplicado
          ? "Ya existe un usuario registrado con ese correo electrónico."
          : "No se pudo crear el usuario.",
        400
      );
    }

    const nuevoUsuario = usuarioCreado.user;

    // 7. Crear o actualizar perfil

    const {
      data: perfilCreado,
      error: perfilCrearError,
    } = await supabaseAdmin
      .from("profiles")
      .upsert(
        {
          id: nuevoUsuario.id,
          nombre,
          apellido: apellido || null,
          telefono: telefono || null,
          role,
          activo: true,
        },
        {
          onConflict: "id",
        }
      )
      .select(
        "id, nombre, apellido, telefono, role, activo"
      )
      .single();

    // 8. Revertir creación si falla el perfil

    if (perfilCrearError || !perfilCreado) {
      console.error(
        "Error creando perfil:",
        perfilCrearError
      );

      const { error: rollbackError } =
        await supabaseAdmin.auth.admin.deleteUser(
          nuevoUsuario.id
        );

      if (rollbackError) {
        console.error(
          "Error revirtiendo creación:",
          rollbackError
        );
      }

      return responderError(
        "No se pudo crear el perfil del usuario.",
        500
      );
    }

    // 9. Los usuarios operativos se crean sin
    // autorizaciones de acceso a clientes.
    // Las autorizaciones se gestionan por separado.

    return NextResponse.json(
      {
        ok: true,
        usuario: {
          id: nuevoUsuario.id,
          email: nuevoUsuario.email,
          nombre: perfilCreado.nombre,
          apellido: perfilCreado.apellido,
          telefono: perfilCreado.telefono,
          role: perfilCreado.role,
          activo: perfilCreado.activo,
        },
      },
      { status: 201 }
    );

  } catch (error) {
    console.error(
      "Error en POST /api/usuarios:",
      error
    );

    return responderError(
      "Ocurrió un error inesperado al crear el usuario.",
      500
    );
  }
}
