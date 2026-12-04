import { createHmac, timingSafeEqual } from "node:crypto";

export const MFA_COOKIE = "ev_mfa";
export const MFA_DURACION_SEGUNDOS = 60 * 60 * 24; // 24 horas

/** El código solo se puede apagar fuera de producción. */
export function mfaActivo() {
  return !(
    process.env.NODE_ENV !== "production" &&
    process.env.MFA_DESACTIVADO === "true"
  );
}

function firmar(datos: string) {
  const secreto = process.env.MFA_SECRET;
  if (!secreto || secreto.length < 32) return null;
  return createHmac("sha256", secreto).update(datos).digest("hex");
}

/** Valor de la cookie: "usuario.vencimiento.firma". */
export function crearCookieMfa(userId: string, ahora = Date.now()) {
  const datos = `${userId}.${ahora + MFA_DURACION_SEGUNDOS * 1000}`;
  const firma = firmar(datos);
  return firma ? `${datos}.${firma}` : null;
}

export function cookieMfaValida(
  valor: string | undefined,
  userId: string,
  ahora = Date.now()
) {
  const [id, vence, firma] = (valor ?? "").split(".");
  if (id !== userId || !firma || !(Number(vence) > ahora)) return false;

  const esperada = firmar(`${id}.${vence}`);
  if (!esperada || esperada.length !== firma.length) return false;

  return timingSafeEqual(Buffer.from(esperada), Buffer.from(firma));
}
