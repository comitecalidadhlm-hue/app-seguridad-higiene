import {
  NextRequest,
  NextResponse,
} from "next/server";

import { randomBytes } from "node:crypto";

import {
  validarSesion,
  ErrorSeguridad,
} from "@/lib/seguridad-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL_DESTINO =
  "dlconsultora.asesor@gmail.com";

function responder(
  datos: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(datos, {
    status,
    headers: {
      "Cache-Control": "no-store",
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

    if (body?.confirmacion !== "ENTREGA") {
      return responder(
        { error: "Confirmación inválida." },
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
        { error: "No se pudo consultar el usuario." },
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
      perfilDestino.activo !== true
    ) {
      return responder(
        { error: "Perfil destinatario inválido." },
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

    const motivo =
      "Restablecimiento excepcional para entrega inicial";

    const {
      data: anterior,
      error: anteriorError,
    } = await supabaseAdmin
      .from("historial_credenciales")
      .select("id")
      .eq("usuario_id", destino.id)
      .eq("motivo", motivo)
      .limit(1);

    if (anteriorError || anterior?.length) {
      return responder(
        {
          error:
            "La entrega ya fue procesada o requiere revisión.",
        },
        409
      );
    }

    const operacionId = crypto.randomUUID();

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

    if (bloqueoError || bloqueo !== true) {
      return responder(
        { error: "No se pudo iniciar la operación." },
        409
      );
    }

    const password =
      randomBytes(18).toString("base64url") +
      "Aa7!";

    const { error: passwordError } =
      await supabaseAdmin.auth.admin.updateUserById(
        destino.id,
        { password }
      );

    if (passwordError) {
      return responder(
        {
          error:
            "No se pudo actualizar la contraseña. Se requiere revisión.",
        },
        500
      );
    }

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
      return responder(
        {
          error:
            "No se pudo verificar la nueva contraseña.",
        },
        500
      );
    }

    const { error: revocacionError } =
      await supabaseAdmin.auth.admin.signOut(
        autenticacion.session.access_token,
        "global"
      );

    if (revocacionError) {
      return responder(
        {
          error:
            "No se pudieron revocar las sesiones anteriores.",
        },
        500
      );
    }

    const ahora = new Date().toISOString();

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
      })
      .eq("usuario_id", destino.id)
      .eq("operacion_id", operacionId)
      .select("usuario_id")
      .single();

    if (actualizacionError || !actualizado) {
      return responder(
        {
          error:
            "No se pudo actualizar el estado de seguridad.",
        },
        500
      );
    }

    const { error: auditoriaError } =
      await supabaseAdmin
        .from("historial_credenciales")
        .insert({
          usuario_id: destino.id,
          ejecutado_por: perfil.id,
          evento: "restablecimiento",
          motivo,
          resultado: "exitoso",
        });

    if (auditoriaError) {
      return responder(
        { error: "No se pudo registrar la auditoría." },
        500
      );
    }

    const {
      data: finalizado,
      error: finalizacionError,
    } = await supabaseAdmin.rpc(
      "finalizar_operacion_credenciales",
      {
        p_usuario_id: destino.id,
        p_operacion_id: operacionId,
      }
    );

    if (
      finalizacionError ||
      finalizado !== true
    ) {
      return responder(
        { error: "Se requiere revisión administrativa." },
        500
      );
    }

    return responder({
      ok: true,
      email: EMAIL_DESTINO,
      password,
    });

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
          "Operación interrumpida. Se requiere revisión.",
      },
      500
    );
  }
}
