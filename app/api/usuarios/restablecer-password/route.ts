import {
  NextRequest,
  NextResponse,
} from "next/server";

import { randomInt } from "node:crypto";

import {
  validarSesion,
  puedeRestablecerPassword,
  ErrorSeguridad,
  type PerfilSeguridad,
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

function generarPassword(): string {
  const grupos = [
    "ABCDEFGHJKLMNPQRSTUVWXYZ",
    "abcdefghijkmnopqrstuvwxyz",
    "23456789",
    "!@#$%&*-_",
  ];

  const caracteres = grupos.join("");

  const resultado = grupos.map(
    (grupo) => grupo[randomInt(grupo.length)]
  );

  while (resultado.length < 16) {
    resultado.push(
      caracteres[randomInt(caracteres.length)]
    );
  }

  for (let i = resultado.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);

    [resultado[i], resultado[j]] = [
      resultado[j],
      resultado[i],
    ];
  }

  return resultado.join("");
}

export async function POST(request: NextRequest) {
  try {
    const {
      perfil: actor,
      supabaseAdmin,
    } = await validarSesion(request);

    if (
      actor.role !== "dueno" &&
      actor.role !== "administrador"
    ) {
      return responder(
        { error: "No tenés permisos suficientes." },
        403
      );
    }

    // Protección temporal durante el desarrollo.
    // No habilitar hasta completar las pruebas.

    if (
      process.env.RESTABLECIMIENTO_PASSWORD_HABILITADO
      !== "true"
    ) {
      return responder(
        {
          error:
            "El restablecimiento de contraseñas todavía no está habilitado.",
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

    const usuarioId =
      typeof body.usuario_id === "string"
        ? body.usuario_id.trim()
        : "";

    const motivo =
      typeof body.motivo === "string"
        ? body.motivo.trim()
        : "";

    const uuidValido =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidValido.test(usuarioId)) {
      return responder(
        { error: "Identificador de usuario inválido." },
        400
      );
    }

    if (motivo.length < 5 || motivo.length > 500) {
      return responder(
        {
          error:
            "Ingresá un motivo de entre 5 y 500 caracteres.",
        },
        400
      );
    }

    const {
      data: destino,
      error: destinoError,
    } = await supabaseAdmin
      .from("profiles")
      .select("id, role, activo")
      .eq("id", usuarioId)
      .single();

    if (destinoError || !destino) {
      return responder(
        { error: "Usuario no disponible." },
        404
      );
    }

    if (
      !puedeRestablecerPassword(
        actor,
        destino as PerfilSeguridad
      )
    ) {
      return responder(
        {
          error:
            "No estás autorizado a restablecer las credenciales de este usuario.",
        },
        403
      );
    }

    const passwordProvisoria = generarPassword();

    const ahora = new Date();

    const vencimiento = new Date(
      ahora.getTime() + 24 * 60 * 60 * 1000
    );

    // Primero bloquear el acceso operativo.

    const {
      error: bloqueoError,
    } = await supabaseAdmin
      .from("seguridad_credenciales")
      .upsert(
        {
          usuario_id: usuarioId,
          cambio_obligatorio: true,
          contraseña_provisoria_emitida_en:
            ahora.toISOString(),
          contraseña_provisoria_vence_en:
            vencimiento.toISOString(),
          restablecido_por: actor.id,
          actualizado_en: ahora.toISOString(),
        },
        {
          onConflict: "usuario_id",
        }
      );

    if (bloqueoError) {
      return responder(
        {
          error:
            "No se pudo preparar el restablecimiento seguro.",
        },
        500
      );
    }

    // Actualizar la contraseña mediante Supabase Auth.

    const {
      error: passwordError,
    } = await supabaseAdmin.auth.admin.updateUserById(
      usuarioId,
      {
        password: passwordProvisoria,
      }
    );

    if (passwordError) {
      await supabaseAdmin
        .from("historial_credenciales")
        .insert({
          usuario_id: usuarioId,
          ejecutado_por: actor.id,
          evento: "restablecimiento",
          motivo,
          resultado: "fallido",
        });

      return responder(
        {
          error:
            "No se pudo actualizar la contraseña. El acceso permanece bloqueado por seguridad. Reintentá el restablecimiento.",
        },
        500
      );
    }

    const {
      error: historialError,
    } = await supabaseAdmin
      .from("historial_credenciales")
      .insert({
        usuario_id: usuarioId,
        ejecutado_por: actor.id,
        evento: "restablecimiento",
        motivo,
        resultado: "exitoso",
      });

    if (historialError) {
      return responder(
        {
          error:
            "No se pudo completar la auditoría. El usuario permanece bloqueado. Reintentá el procedimiento.",
        },
        500
      );
    }

    return responder({
      ok: true,
      usuario_id: usuarioId,
      password_provisoria: passwordProvisoria,
      emitida_en: ahora.toISOString(),
      vence_en: vencimiento.toISOString(),
      cambio_obligatorio: true,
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
          "No se pudo completar el restablecimiento.",
      },
      500
    );
  }
}
