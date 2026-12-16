import {
  NextRequest,
  NextResponse,
} from "next/server";

import { randomUUID } from "node:crypto";

import {
  validarSesion,
  ErrorSeguridad,
} from "@/lib/seguridad-servidor";

import {
  verificarHuellaProvisoria,
} from "@/lib/credenciales-crypto";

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
      credenciales,
      supabaseAuth,
      supabaseAdmin,
    } = await validarSesion(request, true);

    // 1. Verificar habilitación.

    if (
      process.env
        .RESTABLECIMIENTO_PASSWORD_HABILITADO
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

    // 2. Validar solicitud.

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
      passwordNueva.length > 64 ||
      Buffer.byteLength(
        passwordNueva,
        "utf8"
      ) > 72
    ) {
      return responder(
        {
          error:
            "La nueva contraseña debe tener entre 12 y 64 caracteres y no superar los 72 bytes.",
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

    // 3. Adquirir bloqueo exclusivo.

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

    if (
      bloqueoError ||
      bloqueo !== true
    ) {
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
      resultado: "exitoso" | "fallido",
      revocacion = false
    ) {
      const { error } = await supabaseAdmin
        .from("historial_credenciales")
        .insert({
          usuario_id: usuario.id,

          ejecutado_por: usuario.id,

          evento: revocacion
            ? "revocacion_sesiones"
            : cambioObligatorio
              ? "cambio_obligatorio"
              : "cambio_voluntario",

          motivo: revocacion
            ? "Revocación por cambio de contraseña"
            : cambioObligatorio
              ? "Sustitución de contraseña provisoria"
              : "Cambio voluntario de contraseña",

          resultado,
        });

      return !error;
    }

    async function rechazarYLiberar(
      mensaje: string,
      status: number
    ) {
      const auditado =
        await registrarEvento("fallido");

      const liberado =
        await finalizarOperacion();

      if (!auditado || !liberado) {
        return responder(
          {
            error:
              "No se pudo completar el control de seguridad. Se requiere revisión administrativa.",
          },
          500
        );
      }

      return responder(
        { error: mensaje },
        status
      );
    }

    try {
      // 4. Revalidar estado de seguridad.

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
        await registrarEvento("fallido");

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
          estadoActual
            .contraseña_provisoria_emitida_en
            ?? null
        ) !== (
          credenciales
            ?.contraseña_provisoria_emitida_en
            ?? null
        ) ||

        (
          estadoActual
            .contraseña_provisoria_vence_en
            ?? null
        ) !== (
          credenciales
            ?.contraseña_provisoria_vence_en
            ?? null
        ) ||

        (
          estadoActual
            .sesiones_invalidas_antes_de
            ?? null
        ) !== (
          credenciales
            ?.sesiones_invalidas_antes_de
            ?? null
        )
      ) {
        return await rechazarYLiberar(
          "El estado de tus credenciales cambió. Ingresá nuevamente.",
          409
        );
      }

      let operacionEmision:
        string | null = null;

      // 5. Verificación criptográfica
      // de la contraseña provisoria.

      if (cambioObligatorio) {
        const emitida = new Date(
          estadoActual
            .contraseña_provisoria_emitida_en
        ).getTime();

        const vencimiento = new Date(
          estadoActual
            .contraseña_provisoria_vence_en
        ).getTime();

        if (
          !Number.isFinite(emitida) ||
          !Number.isFinite(vencimiento) ||
          vencimiento <= Date.now() ||
          vencimiento <= emitida
        ) {
          return await rechazarYLiberar(
            "La contraseña provisoria venció o no está disponible. Solicitá una nueva.",
            403
          );
        }

        const {
          data: secreto,
          error: secretoError,
        } = await supabaseAdmin
          .from("secretos_credenciales")
          .select(`
            usuario_id,
            huella_provisoria,
            emitida_en,
            vence_en,
            operacion_id
          `)
          .eq("usuario_id", usuario.id)
          .maybeSingle();

        if (secretoError || !secreto) {
          return await rechazarYLiberar(
            "No se pudo verificar la credencial provisoria. Contactá al administrador.",
            403
          );
        }

        const emisionSecreto = new Date(
          secreto.emitida_en
        ).getTime();

        const vencimientoSecreto = new Date(
          secreto.vence_en
        ).getTime();

        if (
          !Number.isFinite(emisionSecreto) ||
          !Number.isFinite(vencimientoSecreto) ||
          emisionSecreto !== emitida ||
          vencimientoSecreto !== vencimiento ||
          vencimientoSecreto <= Date.now()
        ) {
          return await rechazarYLiberar(
            "La credencial provisoria no está vigente. Solicitá una nueva.",
            403
          );
        }

        let huellaValida = false;

        try {
          huellaValida =
            verificarHuellaProvisoria(
              usuario.id,
              secreto.operacion_id,
              passwordActual,
              secreto.huella_provisoria
            );

        } catch {
          return await rechazarYLiberar(
            "El servicio de verificación criptográfica no está disponible.",
            503
          );
        }

        if (!huellaValida) {
          return await rechazarYLiberar(
            "La contraseña provisoria es incorrecta.",
            401
          );
        }

        operacionEmision =
          secreto.operacion_id;
      }

      // 6. Comprobar contraseña actual
      // mediante Supabase Auth.

      const {
        data: autenticacion,
        error: autenticacionError,
      } =
        await supabaseAuth.auth.signInWithPassword({
          email: usuario.email,
          password: passwordActual,
        });

      if (
        autenticacionError ||
        !autenticacion.session ||
        autenticacion.user?.id !== usuario.id
      ) {
        return await rechazarYLiberar(
          "La contraseña actual es incorrecta o no pudo verificarse.",
          401
        );
      }

      // 7. Revalidar usuario activo.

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

        return await rechazarYLiberar(
          "El usuario no está habilitado.",
          403
        );
      }

      // 8. Comprobar nuevamente vigencia.

      if (cambioObligatorio) {
        const vencimiento = new Date(
          estadoActual
            .contraseña_provisoria_vence_en
        ).getTime();

        if (
          !Number.isFinite(vencimiento) ||
          vencimiento <= Date.now()
        ) {
          await supabaseAuth.auth.signOut({
            scope: "local",
          });

          return await rechazarYLiberar(
            "La contraseña provisoria venció.",
            403
          );
        }
      }

      // 9. Actualizar contraseña definitiva.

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

      // 10. Verificar nueva contraseña
      // y obtener sesión para revocación.

      const {
        data: nuevaAutenticacion,
        error: nuevaAutenticacionError,
      } =
        await supabaseAuth.auth.signInWithPassword({
          email: usuario.email,
          password: passwordNueva,
        });

      if (
        nuevaAutenticacionError ||
        !nuevaAutenticacion.session ||
        nuevaAutenticacion.user?.id !==
          usuario.id
      ) {
        await registrarEvento("fallido");

        return responder(
          {
            error:
              "No se pudo verificar la nueva contraseña. Se requiere revisión administrativa.",
          },
          500
        );
      }

      // 11. Revocar todas las sesiones.

      const {
        error: sesionesError,
      } =
        await supabaseAdmin.auth.admin.signOut(
          nuevaAutenticacion
            .session.access_token,
          "global"
        );

      if (sesionesError) {
        await registrarEvento(
          "fallido",
          true
        );

        await registrarEvento("fallido");

        return responder(
          {
            error:
              "No se pudo completar la revocación de sesiones. Se requiere revisión administrativa.",
          },
          500
        );
      }

      const revocacionAuditada =
        await registrarEvento(
          "exitoso",
          true
        );

      if (!revocacionAuditada) {
        await registrarEvento("fallido");

        return responder(
          {
            error:
              "No se pudo auditar la revocación de sesiones.",
          },
          500
        );
      }

      // 12. Eliminar huella provisoria.

      if (
        cambioObligatorio &&
        operacionEmision
      ) {
        const {
          data: secretoEliminado,
          error: eliminacionError,
        } = await supabaseAdmin
          .from("secretos_credenciales")
          .delete()
          .eq("usuario_id", usuario.id)
          .eq(
            "operacion_id",
            operacionEmision
          )
          .select("usuario_id")
          .single();

        if (
          eliminacionError ||
          !secretoEliminado
        ) {
          await registrarEvento("fallido");

          return responder(
            {
              error:
                "No se pudo finalizar la eliminación de la credencial provisoria. Se requiere revisión administrativa.",
            },
            500
          );
        }
      }

      // 13. Actualizar estado de seguridad.

      const ahora =
        new Date().toISOString();

      const {
        data: actualizacion,
        error: actualizacionError,
      } = await supabaseAdmin
        .from("seguridad_credenciales")
        .update({
          cambio_obligatorio: false,

          contraseña_provisoria_emitida_en:
            null,

          contraseña_provisoria_vence_en:
            null,

          ultimo_cambio_en:
            ahora,

          sesiones_invalidas_antes_de:
            ahora,

          actualizado_en:
            ahora,
        })
        .eq("usuario_id", usuario.id)
        .eq("operacion_id", operacionId)
        .eq("operacion_en_curso", true)
        .select("usuario_id")
        .single();

      if (
        actualizacionError ||
        !actualizacion
      ) {
        await registrarEvento("fallido");

        return responder(
          {
            error:
              "No se pudo actualizar el estado de seguridad. Se requiere revisión administrativa.",
          },
          500
        );
      }

      // 14. Registrar auditoría.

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

      // 15. Liberar bloqueo.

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

      // 16. Solicitar nuevo inicio de sesión.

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
        {
          error: error.message,
        },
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
