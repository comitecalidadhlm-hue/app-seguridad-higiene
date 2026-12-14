import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  validarSesion,
  ErrorSeguridad,
} from "@/lib/seguridad-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function responder(
  datos: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(datos, {
    status,
    headers: {
      "Cache-Control": "no-store",
      Pragma: "no-cache",
    },
  });
}

export async function POST(
  request: NextRequest
) {
  try {
    const {
      usuario,
      perfil,
      credenciales,
      supabaseAuth,
    } = await validarSesion(request, true);

    // Mantener deshabilitado hasta completar
    // el circuito integral de seguridad.

    if (
      process.env.RESTABLECIMIENTO_PASSWORD_HABILITADO
        !== "true"
    ) {
      return responder(
        {
          error:
            "El cambio de contraseña todavía no está habilitado.",
        },
        503
      );
    }

    const body = await request
      .json()
      .catch(() => null);

    if (!body || typeof body !== "object") {
      return responder(
        { error: "Solicitud inválida." },
        400
      );
    }

    const passwordActual =
      typeof body.password_actual === "string"
        ? body.password_actual
        : "";

    const passwordNueva =
      typeof body.password_nueva === "string"
        ? body.password_nueva
        : "";

    const confirmacion =
      typeof body.confirmacion === "string"
        ? body.confirmacion
        : "";

    if (
      !passwordActual ||
      passwordActual.length > 128
    ) {
      return responder(
        {
          error:
            "Ingresá tu contraseña actual.",
        },
        400
      );
    }

    if (
      passwordNueva.length < 12 ||
      passwordNueva.length > 64
    ) {
      return responder(
        {
          error:
            "La nueva contraseña debe tener entre 12 y 64 caracteres.",
        },
        400
      );
    }

    if (
      !/[A-Z]/.test(passwordNueva) ||
      !/[a-z]/.test(passwordNueva) ||
      !/[0-9]/.test(passwordNueva) ||
      !/[^A-Za-z0-9\s]/.test(passwordNueva)
    ) {
      return responder(
        {
          error:
            "La contraseña debe incluir mayúsculas, minúsculas, números y caracteres especiales.",
        },
        400
      );
    }

    if (passwordNueva !== confirmacion) {
      return responder(
        {
          error:
            "Las contraseñas no coinciden.",
        },
        400
      );
    }

    if (passwordActual === passwordNueva) {
      return responder(
        {
          error:
            "La nueva contraseña debe ser diferente de la actual.",
        },
        400
      );
    }

    if (!perfil.activo || !usuario.email) {
      return responder(
        {
          error:
            "El usuario no está habilitado.",
        },
        403
      );
    }

    const cambioObligatorio =
      credenciales?.cambio_obligatorio === true;

    if (cambioObligatorio) {
      const vencimiento = new Date(
        credenciales
          .contraseña_provisoria_vence_en
      ).getTime();

      if (
        !Number.isFinite(vencimiento) ||
        vencimiento <= Date.now()
      ) {
        return responder(
          {
            error:
              "La contraseña provisoria venció. Solicitá una nueva al administrador.",
          },
          403
        );
      }
    }

    // Verificar la contraseña actual mediante
    // una autenticación nueva en Supabase.

    const {
      data: autenticacion,
      error: autenticacionError,
    } = await supabaseAuth.auth.signInWithPassword({
      email: usuario.email,
      password: passwordActual,
    });

    if (
      autenticacionError ||
      !autenticacion.session ||
      autenticacion.user?.id !== usuario.id
    ) {
      return responder(
        {
          error:
            "La contraseña actual es incorrecta.",
        },
        401
      );
    }

    // La comprobación de identidad fue exitosa.
    // La modificación definitiva se incorporará
    // junto con el control transaccional de
    // credenciales y revocación de sesiones.

    await supabaseAuth.auth.signOut({
      scope: "local",
    });

    return responder(
      {
        ok: false,
        verificacion_correcta: true,
        cambio_obligatorio: cambioObligatorio,
        error:
          "La validación fue exitosa. El cambio definitivo todavía no está habilitado.",
      },
      503
    );

  } catch (error) {
    if (error instanceof ErrorSeguridad) {
      return responder(
        { error: error.message },
        error.status
      );
    }

    return responder(
      {
        error:
          "No se pudo procesar el cambio de contraseña.",
      },
      500
    );
  }
}
