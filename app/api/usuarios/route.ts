import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type Rol =
  | "dueno"
  | "administrador"
  | "tecnico"
  | "consulta";

type CrearUsuarioBody = {
  nombre?: string;
  apellido?: string;
  telefono?: string;
  email?: string;
  password?: string;
  role?: Rol;
};

export async function POST(request: NextRequest) {
  try {
    /*
     * ============================================================
     * 1. VARIABLES DE ENTORNO
     * ============================================================
     */

    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL;

    const publishableKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl) {
      console.error(
        "Falta NEXT_PUBLIC_SUPABASE_URL"
      );

      return NextResponse.json(
        {
          error:
            "Falta configurar NEXT_PUBLIC_SUPABASE_URL.",
        },
        {
          status: 500,
        }
      );
    }

    if (!publishableKey) {
      console.error(
        "Falta NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
      );

      return NextResponse.json(
        {
          error:
            "Falta configurar NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
        },
        {
          status: 500,
        }
      );
    }

    if (!serviceRoleKey) {
      console.error(
        "Falta SUPABASE_SERVICE_ROLE_KEY"
      );

      return NextResponse.json(
        {
          error:
            "Falta configurar SUPABASE_SERVICE_ROLE_KEY en el servidor.",
        },
        {
          status: 500,
        }
      );
    }

    /*
     * ============================================================
     * 2. OBTENER TOKEN DEL USUARIO QUE HACE LA PETICIÓN
     * ============================================================
     */

    const authorization =
      request.headers.get("authorization");

    if (
      !authorization ||
      !authorization.startsWith("Bearer ")
    ) {
      return NextResponse.json(
        {
          error:
            "No se recibió una sesión válida.",
        },
        {
          status: 401,
        }
      );
    }

    const accessToken =
      authorization.substring(7);

    if (!accessToken) {
      return NextResponse.json(
        {
          error:
            "Token de sesión inválido.",
        },
        {
          status: 401,
        }
      );
    }

    /*
     * ============================================================
     * 3. CLIENTE NORMAL
     *
     * Lo usamos solamente para comprobar quién está autenticado.
     * ============================================================
     */

    const supabaseAuth =
      createClient(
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
    } =
      await supabaseAuth.auth.getUser(
        accessToken
      );

    if (
      userError ||
      !userData.user
    ) {
      console.error(
        "Error validando sesión:",
        userError
      );

      return NextResponse.json(
        {
          error:
            "La sesión no es válida o expiró.",
        },
        {
          status: 401,
        }
      );
    }

    const usuarioActual =
      userData.user;

    /*
     * ============================================================
     * 4. CLIENTE ADMINISTRATIVO
     *
     * IMPORTANTE:
     * usa SUPABASE_SERVICE_ROLE_KEY.
     *
     * Este código corre únicamente en el servidor.
     * ============================================================
     */

    const supabaseAdmin =
      createClient(
        supabaseUrl,
        serviceRoleKey,
        {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        }
      );

    /*
     * ============================================================
     * 5. OBTENER PERFIL Y ROL DEL USUARIO ACTUAL
     * ============================================================
     */

    const {
      data: perfilActual,
      error: perfilActualError,
    } = await supabaseAdmin
      .from("profiles")
      .select(`
        id,
        role,
        activo
      `)
      .eq(
        "id",
        usuarioActual.id
      )
      .single();

    if (
      perfilActualError ||
      !perfilActual
    ) {
      console.error(
        "No se pudo obtener el perfil actual:",
        perfilActualError
      );

      return NextResponse.json(
        {
          error:
            "No se pudo validar el perfil del usuario actual.",
        },
        {
          status: 403,
        }
      );
    }

    if (!perfilActual.activo) {
      return NextResponse.json(
        {
          error:
            "El usuario actual está inactivo.",
        },
        {
          status: 403,
        }
      );
    }

    const rolActual =
      perfilActual.role as Rol;

    /*
     * Solo:
     *
     * dueno = Superadministrador
     * administrador = Administrador
     *
     * pueden crear usuarios.
     */

    if (
      rolActual !== "dueno" &&
      rolActual !== "administrador"
    ) {
      return NextResponse.json(
        {
          error:
            "No tenés permisos para crear usuarios.",
        },
        {
          status: 403,
        }
      );
    }

    /*
     * ============================================================
     * 6. LEER DATOS DEL FORMULARIO
     * ============================================================
     */

    let body: CrearUsuarioBody;

    try {
      body =
        (await request.json()) as CrearUsuarioBody;
    } catch {
      return NextResponse.json(
        {
          error:
            "Los datos enviados no son válidos.",
        },
        {
          status: 400,
        }
      );
    }

    const nombre =
      String(
        body.nombre ?? ""
      ).trim();

    const apellido =
      String(
        body.apellido ?? ""
      ).trim();

    const telefono =
      String(
        body.telefono ?? ""
      ).trim();

    const email =
      String(
        body.email ?? ""
      )
        .trim()
        .toLowerCase();

    const password =
      String(
        body.password ?? ""
      );

    const role =
      body.role;

    /*
     * ============================================================
     * 7. VALIDACIONES
     * ============================================================
     */

    if (!nombre) {
      return NextResponse.json(
        {
          error:
            "El nombre es obligatorio.",
        },
        {
          status: 400,
        }
      );
    }

    if (!email) {
      return NextResponse.json(
        {
          error:
            "El correo electrónico es obligatorio.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      !email.includes("@")
    ) {
      return NextResponse.json(
        {
          error:
            "El correo electrónico no es válido.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      password.length < 8
    ) {
      return NextResponse.json(
        {
          error:
            "La contraseña debe tener al menos 8 caracteres.",
        },
        {
          status: 400,
        }
      );
    }

    const rolesValidos: Rol[] = [
      "dueno",
      "administrador",
      "tecnico",
      "consulta",
    ];

    if (
      !role ||
      !rolesValidos.includes(role)
    ) {
      return NextResponse.json(
        {
          error:
            "El rol seleccionado no es válido.",
        },
        {
          status: 400,
        }
      );
    }

    /*
     * ============================================================
     * 8. REGLA CRÍTICA DE SEGURIDAD
     *
     * Un Administrador NO puede crear un Superadministrador.
     * ============================================================
     */

    if (
      rolActual === "administrador" &&
      role === "dueno"
    ) {
      return NextResponse.json(
        {
          error:
            "Un Administrador no puede crear un Superadministrador.",
        },
        {
          status: 403,
        }
      );
    }

    /*
     * ============================================================
     * 9. CREAR USUARIO EN SUPABASE AUTH
     * ============================================================
     */

    const {
      data: usuarioCreado,
      error: usuarioCrearError,
    } =
      await supabaseAdmin.auth.admin.createUser(
        {
          email,
          password,

          /*
           * Lo dejamos confirmado para que
           * pueda ingresar directamente.
           */

          email_confirm: true,

          /*
           * Metadata opcional.
           */

          user_metadata: {
            nombre,
            apellido:
              apellido || null,
          },
        }
      );

    if (
      usuarioCrearError ||
      !usuarioCreado.user
    ) {
      console.error(
        "Error creando usuario Auth:",
        usuarioCrearError
      );

      let mensaje =
        usuarioCrearError?.message ||
        "No se pudo crear el usuario.";

      /*
       * Mensaje un poco más amigable
       * para correo ya registrado.
       */

      const mensajeLower =
        mensaje.toLowerCase();

      if (
        mensajeLower.includes(
          "already"
        ) ||
        mensajeLower.includes(
          "registered"
        )
      ) {
        mensaje =
          "Ya existe un usuario registrado con ese correo electrónico.";
      }

      return NextResponse.json(
        {
          error: mensaje,
        },
        {
          status: 400,
        }
      );
    }

    const nuevoUsuario =
      usuarioCreado.user;

    /*
     * ============================================================
     * 10. CREAR / ACTUALIZAR PROFILE
     *
     * Usamos UPSERT porque podría existir un trigger
     * que haya creado automáticamente la fila.
     * ============================================================
     */

    const {
      data: perfilCreado,
      error: perfilCrearError,
    } = await supabaseAdmin
      .from("profiles")
      .upsert(
        {
          id:
            nuevoUsuario.id,

          nombre,

          apellido:
            apellido || null,

          telefono:
            telefono || null,

          role,

          activo: true,
        },
        {
          onConflict: "id",
        }
      )
      .select(`
        id,
        nombre,
        apellido,
        telefono,
        role,
        activo
      `)
      .single();

    /*
     * ============================================================
     * 11. ROLLBACK SI FALLA PROFILE
     *
     * No queremos dejar una cuenta en auth.users
     * sin su perfil correspondiente.
     * ============================================================
     */

    if (
      perfilCrearError ||
      !perfilCreado
    ) {
      console.error(
        "Error creando profile:",
        perfilCrearError
      );

      const {
        error: rollbackError,
      } =
        await supabaseAdmin.auth.admin.deleteUser(
          nuevoUsuario.id
        );

      if (rollbackError) {
        console.error(
          "También falló el rollback:",
          rollbackError
        );
      }

      return NextResponse.json(
        {
          error:
            perfilCrearError?.message ||
            "No se pudo crear el perfil del usuario.",
        },
        {
          status: 500,
        }
      );
    }

    /*
     * ============================================================
     * 12. RESPUESTA EXITOSA
     * ============================================================
     */

    return NextResponse.json(
      {
        ok: true,

        usuario: {
          id:
            nuevoUsuario.id,

          email:
            nuevoUsuario.email,

          nombre:
            perfilCreado.nombre,

          apellido:
            perfilCreado.apellido,

          telefono:
            perfilCreado.telefono,

          role:
            perfilCreado.role,

          activo:
            perfilCreado.activo,
        },
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    /*
     * ============================================================
     * ERROR GENERAL
     * ============================================================
     */

    console.error(
      "Error inesperado en POST /api/usuarios:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Ocurrió un error inesperado al crear el usuario.",
      },
      {
        status: 500,
      }
    );
  }
}