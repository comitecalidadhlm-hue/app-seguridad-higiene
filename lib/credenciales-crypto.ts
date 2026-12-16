import {
  createHmac,
  timingSafeEqual,
} from "node:crypto";

function obtenerClave(): string {
  const clave =
    process.env.CREDENCIALES_HMAC_SECRET;

  if (!clave || clave.length < 64) {
    throw new Error(
      "Configuración criptográfica no disponible."
    );
  }

  return clave;
}

export function generarHuellaProvisoria(
  usuarioId: string,
  operacionId: string,
  password: string
): string {
  const contenido = JSON.stringify([
    "credencial-provisoria-v1",
    usuarioId,
    operacionId,
    password,
  ]);

  return createHmac(
    "sha256",
    obtenerClave()
  )
    .update(contenido, "utf8")
    .digest("hex");
}

export function verificarHuellaProvisoria(
  usuarioId: string,
  operacionId: string,
  password: string,
  huellaGuardada: string
): boolean {
  if (
    !/^[0-9a-f]{64}$/.test(huellaGuardada)
  ) {
    return false;
  }

  const huellaCalculada =
    generarHuellaProvisoria(
      usuarioId,
      operacionId,
      password
    );

  const calculada = Buffer.from(
    huellaCalculada,
    "hex"
  );

  const guardada = Buffer.from(
    huellaGuardada,
    "hex"
  );

  return timingSafeEqual(
    calculada,
    guardada
  );
}
