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
export const maxDuration = 60;

const EMAIL_DESTINO =
  "dlconsultora.asesor@gmail.com";

const MOTIVO =
  "Segunda emision controlada para entrega inicial";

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
      perfil,
      supabaseAdmin,
      supabaseAuth,
    } = await validarSesion(request);

    if (perfil.role !== "dueno") {
      return responder(
        { error: "Acceso no autorizado." },
        403
      );
    }

    const body = await request
      .json()
      .catch(() => null);

    if (
      body?.confirmacion !==
      "ENTREGA DEFINITIVA"
    ) {
      return responder(
        { error: "Confirmación inválida." },
        400
      );
    }

    const password =
      typeof body.password === "string"
        ? body.password
        : "";

    const confirmacionPassword =
      typeof body.confirmacion_password === "string"
        ? body.confirmacion_password
        : "";

    if (
      password.length < 16 ||
      password.length > 64 ||
      Buffer.byteLength(password, "utf8") > 72 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password) ||
      !/[^A-Za-z0-9\s]/.test(password)
    ) {
      return responder(
        {
          error:
            "La contraseña debe tener al menos 16 caracteres, mayúsculas, minúsculas, números y símbolos.",
        },
        400
      );
    }

    if (password !== confirmacionPassword) {
      return responder(
        {
          error:
            "Las contraseñas no coinciden.",
        },
        400
      );
    }

    const {
      data: usuarios,
      error: usuariosError,
    } =
      await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 100,
      });

    if (usuariosError) {
      return responder(
        {
          error:
            "No se pudo consultar el usuario.",
        },
        500
      );
    }

    const destino = usuarios.users.find(
      (u) =>
        u.email?.toLowerCase() ===
        EMAIL_DESTINO
    );

    if (!destino) {
      return responder(
        { error: "Usuario no encontrado." },
        404
      );
    }

    const {
      data: perfilDestino,
      error: perfilError,
    } = await supabaseAdmin
      .from("profiles")
      .select("id, role, activo")
      .eq("id", destino.id)
      .single();

    if (
      perfilError ||
      !perfilDestino ||
      perfilDestino.role !== "administrador" ||
      perfilDestino.activo !== true ||
      destino.id === perfil.id
    ) {
      return responder(
        {
          error:
            "Perfil destinatario inválido.",
        },
        403
      );
    }

    const {
      data: seguridad,
      error: seguridadError,
    } = await supabaseAdmin
      .from("seguridad_credenciales")
      .select("*")
      .eq("usuario_id", destino.id)
      .single();

    if (
      seguridadError ||
      !seguridad ||
      seguridad.operacion_en_curso ||
      seguridad.cambio_obligatorio
    ) {
      return responder(
        {
          error:
            "La cuenta requiere revisión de seguridad.",
        },
        409
      );
    }

    const operacionId = randomUUID();

    const {
      data: bloqueo,
      error: bloqueoError,
    } = await supabaseAdmin.rpc(
      "iniciar_operacion_credenciales",
      {
        p_usuario_id: destino.id,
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
            "No se pudo iniciar la operación.",
        },
        409
      );
    }

    async function finalizarOperacion() {
      const { data, error } =
        await supabaseAdmin.rpc(
          "finalizar_operacion_credenciales",
          {
            p_usuario_id: destino!.id,
            p_operacion_id: operacionId,
          }
        );

      return !error && data === true;
    }

    async function registrarEvento(
      resultado: "exitoso" | "fallido",
      evento:
        | "restablecimiento"
        | "revocacion_sesiones" =
          "restablecimiento"
    ) {
      const { error } = await supabaseAdmin
        .from("historial_credenciales")
        .insert({
          usuario_id: destino!.id,
          ejecutado_por: perfil.id,
          evento,
          motivo: MOTIVO,
          resultado,
        });

      return !error;
    }

    try {
      const {
        perfil: actorActual,
      } = await validarSesion(request);

      const {
        data: destinoActual,
        error: destinoActualError,
      } = await supabaseAdmin
        .from("profiles")
        .select("role, activo")
        .eq("id", destino.id)
        .single();

      const {
        data: estadoActual,
        error: estadoError,
      } = await supabaseAdmin
        .from("seguridad_credenciales")
        .select("*")
        .eq("usuario_id", destino.id)
        .eq("operacion_id", operacionId)
        .eq("operacion_en_curso", true)
        .single();

      if (
        actorActual.role !== "dueno" ||
        destinoActualError ||
        destinoActual?.role !== "administrador" ||
        destinoActual?.activo !== true ||
        estadoError ||
        !estadoActual ||
        estadoActual.cambio_obligatorio
      ) {
        await finalizarOperacion();

        return responder(
          {
            error:
              "Las condiciones de seguridad cambiaron.",
          },
          409
        );
      }

      // Verificar que esta segunda emisión
      // no haya sido ejecutada anteriormente.

      const {
        data: anterior,
        error: anteriorError,
      } = await supabaseAdmin
        .from("historial_credenciales")
        .select("id")
        .eq("usuario_id", destino.id)
        .eq("evento", "restablecimiento")
        .eq("motivo", MOTIVO)
        .eq("resultado", "exitoso")
        .limit(1);

      if (
        anteriorError ||
        anterior?.length
      ) {
        const liberado =
          await finalizarOperacion();

        return responder(
          {
            error: liberado
              ? "La segunda emisión ya fue realizada o no pudo verificarse."
              : "Se requiere revisión administrativa.",
          },
          liberado ? 409 : 500
        );
      }

      // Actualizar exclusivamente
      // la contraseña del destinatario.

      const {
        error: passwordError,
      } =
        await supabaseAdmin.auth.admin.updateUserById(
          destino.id,
          { password }
        );

      if (passwordError) {
        await registrarEvento("fallido");

        return responder(
          {
            error:
              "No se pudo actualizar la contraseña. Se requiere revisión.",
          },
          500
        );
      }

      // Verificar la contraseña establecida.

      const {
        data: autenticacion,
        error: autenticacionError,
      } =
        await supabaseAuth.auth.signInWithPassword({
          email: EMAIL_DESTINO,
          password,
        });

      if (
        autenticacionError ||
        !autenticacion.session ||
        autenticacion.user?.id !== destino.id
      ) {
        await registrarEvento("fallido");

        return responder(
          {
            error:
              "No se pudo verificar la nueva contraseña.",
          },
          500
        );
      }

      // Revocar sesiones anteriores.

      const {
        error: revocacionError,
      } =
        await supabaseAdmin.auth.admin.signOut(
          autenticacion.session.access_token,
          "global"
        );

      if (revocacionError) {
        await registrarEvento(
          "fallido",
          "revocacion_sesiones"
        );

        await registrarEvento("fallido");

        return responder(
          {
            error:
              "No se pudieron revocar las sesiones.",
          },
          500
        );
      }

      const revocacionAuditada =
        await registrarEvento(
          "exitoso",
          "revocacion_sesiones"
        );

      if (!revocacionAuditada) {
        return responder(
          {
            error:
              "No se pudo auditar la revocación.",
          },
          500
        );
      }

      const ahora =
        new Date().toISOString();

      const {
        data: actualizado,
        error: actualizacionError,
      } = await supabaseAdmin
        .from("seguridad_credenciales")
        .update({
          ultimo_cambio_en: ahora,

          sesiones_invalidas_antes_de: ahora,

          actualizado_en: ahora,

          cambio_obligatorio: false,

          contraseña_provisoria_emitida_en:
            null,

          contraseña_provisoria_vence_en:
            null,

          restablecido_por: perfil.id,
        })
        .eq("usuario_id", destino.id)
        .eq("operacion_id", operacionId)
        .eq("operacion_en_curso", true)
        .select("usuario_id")
        .single();

      if (
        actualizacionError ||
        !actualizado
      ) {
        await registrarEvento("fallido");

        return responder(
          {
            error:
              "No se pudo actualizar el estado de seguridad.",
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
              "No se pudo registrar la auditoría.",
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
              "Se requiere revisión administrativa.",
          },
          500
        );
      }

      // No devolver la contraseña.

      return responder({
        ok: true,
        email: EMAIL_DESTINO,
        mensaje:
          "Contraseña establecida correctamente.",
      });

    } catch {
      await registrarEvento("fallido");

      return responder(
        {
          error:
            "Operación interrumpida. Se requiere revisión.",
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
          "No se pudo completar la entrega.",
      },
      500
    );
  }
}
