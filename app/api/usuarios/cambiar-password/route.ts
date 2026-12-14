import {
  NextRequest,
  NextResponse,
} from "next/server";

import { randomUUID } from "node:crypto";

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

export async function POST(request: NextRequest) {
  try {
    const {
      usuario,
      credenciales,
      supabaseAuth,
      supabaseAdmin,
    } = await validarSesion(request, true);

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

    const body = await request.json().catch(() => null);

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
          error: "Ingresá tu contraseña actual.",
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
          error: "Las contraseñas no coinciden.",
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

    if (!usuario.email) {
      return responder(
        {
          error: "Usuario no disponible.",
        },
        403
      );
    }

    const cambioObligatorio =
      credenciales?.cambio_obligatorio === true;

    const operacionId = randomUUID();

    const {
      data: bloqueo,
      error: bloqueoError,
    } = await supabaseAdmin.rpc(
      "iniciar_operacion_credenciales",
      {
        p_usuario_id: usuario.id,
        p_operacion_id: operacionId,
      }
    );

    if (bloqueoError || bloqueo !== true) {
      return responder(
        {
          error:
            "Existe otra operación de seguridad o no se pudo iniciar el cambio.",
        },
        409
      );
    }

    async function finalizarOperacion() {
      const { data, error } =
        await supabaseAdmin.rpc(
          "finalizar_operacion_credenciales",
          {
            p_usuario_id: usuario.id,
            p_operacion_id: operacionId,
          }
        );

      return !error && data === true;
    }

    async function registrarEvento(
      resultado: "exitoso" | "fallido"
    ) {
      const { error } = await supabaseAdmin
        .from("historial_credenciales")
        .insert({
          usuario_id: usuario.id,
          ejecutado_por: usuario.id,
          evento: cambioObligatorio
            ? "cambio_obligatorio"
            : "cambio_voluntario",
          motivo: cambioObligatorio
            ? "Sustitución de contraseña provisoria"
            : "Cambio voluntario de contraseña",
          resultado,
        });

      return !error;
    }

    try {
      // Revalidar el estado después de adquirir
      // el bloqueo de la operación.

      const {
        data: estadoActual,
        error: estadoError,
      } = await supabaseAdmin
        .from("seguridad_credenciales")
        .select("*")
        .eq("usuario_id", usuario.id)
        .eq("operacion_id", operacionId)
        .eq("operacion_en_curso", true)
        .single();

      if (estadoError || !estadoActual) {
        return responder(
          {
            error:
              "No se pudo verificar el estado de seguridad. Se requiere revisión administrativa.",
          },
          500
        );
      }

      if (
        estadoActual.cambio_obligatorio !==
          cambioObligatorio ||
        (
          estadoActual.contraseña_provisoria_emitida_en
            ?? null
        ) !== (
          credenciales?.contraseña_provisoria_emitida_en
            ?? null
        ) ||
        (
          estadoActual.sesiones_invalidas_antes_de
            ?? null
        ) !== (
          credenciales?.sesiones_invalidas_antes_de
            ?? null
        )
      ) {
        await finalizarOperacion();

        return responder(
          {
            error:
              "El estado de tus credenciales cambió. Ingresá nuevamente.",
          },
          409
        );
      }

      if (cambioObligatorio) {
        const vencimiento = new Date(
          estadoActual
            .contraseña_provisoria_vence_en
        ).getTime();

        if (
          !Number.isFinite(vencimiento) ||
          vencimiento <= Date.now()
        ) {
          await finalizarOperacion();

          return responder(
            {
              error:
                "La contraseña provisoria venció. Solicitá una nueva.",
            },
            403
          );
        }
      }

      // Comprobar la contraseña actual mediante
      // una nueva autenticación.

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
        await registrarEvento("fallido");

        const liberado =
          await finalizarOperacion();

        if (!liberado) {
          return responder(
            {
              error:
                "No se pudo finalizar la verificación. Se requiere revisión administrativa.",
            },
            500
          );
        }

        return responder(
          {
            error:
              "La contraseña actual es incorrecta o no pudo verificarse.",
          },
          401
        );
      }

      // Revalidar que el usuario continúa activo.

      const {
        data: perfilActual,
        error: perfilError,
      } = await supabaseAdmin
        .from("profiles")
        .select("activo")
        .eq("id", usuario.id)
        .single();

      if (
        perfilError ||
        perfilActual?.activo !== true
      ) {
        await supabaseAuth.auth.signOut({
          scope: "local",
        });

        await finalizarOperacion();

        return responder(
          {
            error: "El usuario no está habilitado.",
          },
          403
        );
      }

      // Comprobar nuevamente el vencimiento.

      if (
        cambioObligatorio &&
        new Date(
          estadoActual
            .contraseña_provisoria_vence_en
        ).getTime() <= Date.now()
      ) {
        await supabaseAuth.auth.signOut({
          scope: "local",
        });

        await finalizarOperacion();

        return responder(
          {
            error:
              "La contraseña provisoria venció.",
          },
          403
        );
      }

      // Establecer la contraseña definitiva.

      const {
        error: passwordError,
      } =
        await supabaseAdmin.auth.admin.updateUserById(
          usuario.id,
          {
            password: passwordNueva,
          }
        );

      if (passwordError) {
        await registrarEvento("fallido");

        return responder(
          {
            error:
              "No se pudo completar el cambio. La cuenta permanece bloqueada para revisión.",
          },
          500
        );
      }

      // Revocar las sesiones de autenticación
      // mediante la sesión recién verificada.

      const {
        error: sesionesError,
      } = await supabaseAdmin.auth.admin.signOut(
        autenticacion.session.access_token,
        "global"
      );

      if (sesionesError) {
        await registrarEvento("fallido");

        return responder(
          {
            error:
              "No se pudo completar la revocación de sesiones. Se requiere revisión administrativa.",
          },
          500
        );
      }

      const ahora = new Date().toISOString();

      // Actualizar el estado de las credenciales
      // y establecer una nueva fecha de corte.

      const {
        data: actualizacion,
        error: actualizacionError,
      } = await supabaseAdmin
        .from("seguridad_credenciales")
        .update({
          cambio_obligatorio: false,

          contraseña_provisoria_emitida_en: null,

          contraseña_provisoria_vence_en: null,

          ultimo_cambio_en: ahora,

          sesiones_invalidas_antes_de: ahora,

          actualizado_en: ahora,
        })
        .eq("usuario_id", usuario.id)
        .eq("operacion_id", operacionId)
        .eq("operacion_en_curso", true)
        .select("usuario_id")
        .single();

      if (actualizacionError || !actualizacion) {
        await registrarEvento("fallido");

        return responder(
          {
            error:
              "No se pudo actualizar el estado de seguridad. Se requiere revisión administrativa.",
          },
          500
        );
      }

      const auditado =
        await registrarEvento("exitoso");

      if (!auditado) {
        return responder(
          {
            error:
              "No se pudo completar la auditoría. La cuenta permanece bloqueada.",
          },
          500
        );
      }

      const finalizado =
        await finalizarOperacion();

      if (!finalizado) {
        return responder(
          {
            error:
              "No se pudo finalizar la operación. Se requiere revisión administrativa.",
          },
          500
        );
      }

      return responder({
        ok: true,
        mensaje:
          "Contraseña actualizada correctamente.",
        cambio_obligatorio: false,
        requiere_nuevo_ingreso: true,
      });

    } catch {
      await registrarEvento("fallido");

      return responder(
        {
          error:
            "La operación fue interrumpida. Se requiere revisión administrativa.",
        },
        500
      );
    }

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
