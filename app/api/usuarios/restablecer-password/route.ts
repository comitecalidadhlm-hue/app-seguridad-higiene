import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  randomInt,
  randomUUID,
} from "node:crypto";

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

    if (
      process.env.RESTABLECIMIENTO_PASSWORD_HABILITADO
        !== "true"
    ) {
      return responder(
        {
          error:
            "El restablecimiento todavía no está habilitado.",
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
        { error: "Identificador inválido." },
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
            "No estás autorizado a restablecer este usuario.",
        },
        403
      );
    }

    const operacionId = randomUUID();

    const {
      data: bloqueo,
      error: bloqueoError,
    } = await supabaseAdmin.rpc(
      "iniciar_operacion_credenciales",
      {
        p_usuario_id: usuarioId,
        p_operacion_id: operacionId,
      }
    );

    if (bloqueoError || bloqueo !== true) {
      return responder(
        {
          error:
            "No se pudo iniciar la operación. Puede existir otra operación en curso.",
        },
        409
      );
    }

    async function registrarEvento(
      resultado: "exitoso" | "fallido"
    ) {
      const { error } = await supabaseAdmin
        .from("historial_credenciales")
        .insert({
          usuario_id: usuarioId,
          ejecutado_por: actor.id,
          evento: "restablecimiento",
          motivo,
          resultado,
        });

      return !error;
    }

    async function finalizarOperacion() {
      const { data, error } =
        await supabaseAdmin.rpc(
          "finalizar_operacion_credenciales",
          {
            p_usuario_id: usuarioId,
            p_operacion_id: operacionId,
          }
        );

      return !error && data === true;
    }

    try {
      // Revalidar los permisos después de
      // adquirir el bloqueo.

      const {
        perfil: actorActual,
      } = await validarSesion(request);

      const {
        data: destinoActual,
        error: destinoActualError,
      } = await supabaseAdmin
        .from("profiles")
        .select("id, role, activo")
        .eq("id", usuarioId)
        .single();

      if (
        destinoActualError ||
        !destinoActual ||
        !puedeRestablecerPassword(
          actorActual,
          destinoActual as PerfilSeguridad
        )
      ) {
        await finalizarOperacion();

        return responder(
          {
            error:
              "Los permisos del usuario cambiaron.",
          },
          403
        );
      }

      const passwordProvisoria =
        generarPassword();

      const ahora = new Date();

      const vencimiento = new Date(
        ahora.getTime() + 24 * 60 * 60 * 1000
      );

      const {
        data: credencial,
        error: credencialError,
      } = await supabaseAdmin
        .from("seguridad_credenciales")
        .update({
          cambio_obligatorio: true,

          contraseña_provisoria_emitida_en:
            ahora.toISOString(),

          contraseña_provisoria_vence_en:
            vencimiento.toISOString(),

          sesiones_invalidas_antes_de:
            ahora.toISOString(),

          restablecido_por: actor.id,

          actualizado_en:
            ahora.toISOString(),
        })
        .eq("usuario_id", usuarioId)
        .eq("operacion_id", operacionId)
        .eq("operacion_en_curso", true)
        .select("usuario_id")
        .single();

      if (credencialError || !credencial) {
        await registrarEvento("fallido");

        return responder(
          {
            error:
              "No se pudo preparar la credencial. La operación quedó bloqueada para revisión.",
          },
          500
        );
      }

      const {
        error: passwordError,
      } =
        await supabaseAdmin.auth.admin.updateUserById(
          usuarioId,
          {
            password: passwordProvisoria,
          }
        );

      if (passwordError) {
        await registrarEvento("fallido");

        return responder(
          {
            error:
              "No se pudo modificar la contraseña. La cuenta permanece bloqueada para revisión.",
          },
          500
        );
      }

      // Actualizar la fecha de corte después
      // de modificar la contraseña.

      const {
        data: corte,
        error: corteError,
      } = await supabaseAdmin
        .from("seguridad_credenciales")
        .update({
          sesiones_invalidas_antes_de:
            new Date().toISOString(),

          actualizado_en:
            new Date().toISOString(),
        })
        .eq("usuario_id", usuarioId)
        .eq("operacion_id", operacionId)
        .eq("operacion_en_curso", true)
        .select("usuario_id")
        .single();

      if (corteError || !corte) {
        await registrarEvento("fallido");

        return responder(
          {
            error:
              "No se pudo completar el control de sesiones. La cuenta permanece bloqueada.",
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
              "No se pudo registrar la auditoría. La cuenta permanece bloqueada.",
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
        usuario_id: usuarioId,
        password_provisoria: passwordProvisoria,
        emitida_en: ahora.toISOString(),
        vence_en: vencimiento.toISOString(),
        cambio_obligatorio: true,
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
          "No se pudo completar el restablecimiento.",
      },
      500
    );
  }
}
