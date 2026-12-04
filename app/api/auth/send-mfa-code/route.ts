import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { Resend } from "resend";

import { createSupabaseServer } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import {
  getMFACodeEmailHTML,
  getMFACodeEmailText,
} from "@/lib/emails/mfa-code-template";

export const runtime = "nodejs";

function generateMFACode(): string {
  return randomInt(100000, 1000000).toString();
}

export async function POST() {
  try {
    const resendApiKey = process.env.RESEND_API_KEY;

    if (!resendApiKey || resendApiKey.includes("REPLACE_ME")) {
      return NextResponse.json(
        { error: "Servicio de correo no configurado. Contacta al administrador." },
        { status: 503 }
      );
    }

    const supabase = await createSupabaseServer();
    const admin = createSupabaseAdmin();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        { error: "No autenticado. Por favor, inicia sesión nuevamente." },
        { status: 401 }
      );
    }

    const { data: perfil, error: perfilError } = await admin
      .from("usuarios")
      .select("nombre, correo")
      .eq("auth_user_id", user.id)
      .single();

    if (perfilError || !perfil?.correo) {
      return NextResponse.json(
        { error: "Perfil no encontrado o sin correo registrado." },
        { status: 404 }
      );
    }

    const resend = new Resend(resendApiKey);

    // Si se envió un código hace menos de un minuto, no mandar otro.
    const { data: reciente } = await admin
      .from("mfa_email_codes")
      .select("id")
      .eq("user_id", user.id)
      .eq("used", false)
      .gt("created_at", new Date(Date.now() - 60 * 1000).toISOString())
      .limit(1)
      .maybeSingle();

    if (reciente) {
      return NextResponse.json({
        success: true,
        message: "Ya te enviamos un código. Revisa tu correo.",
      });
    }

    // Invalidar códigos anteriores que todavía no se han usado.
    const { error: invalidateError } = await admin
      .from("mfa_email_codes")
      .update({ used: true })
      .eq("user_id", user.id)
      .eq("used", false);

    if (invalidateError) {
      console.error("No se pudieron invalidar los códigos MFA anteriores.");

      return NextResponse.json(
        { error: "No se pudo generar el código de verificación." },
        { status: 500 }
      );
    }

    const code = generateMFACode();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const { error: insertError } = await admin
      .from("mfa_email_codes")
      .insert({
        user_id: user.id,
        code,
        expires_at: expiresAt.toISOString(),
      });

    if (insertError) {
      console.error("No se pudo guardar el código MFA.");

      return NextResponse.json(
        { error: "No se pudo generar el código de verificación." },
        { status: 500 }
      );
    }

    const { error: emailError } = await resend.emails.send({
      from: process.env.CORREO_REMITENTE ?? "MUSADE <noreply@thegreatestdev.org>",
      to: perfil.correo,
      subject: `Tu código de verificación es ${code}`,
      html: getMFACodeEmailHTML(code, perfil.nombre),
      text: getMFACodeEmailText(code, perfil.nombre),
    });

    if (emailError) {
      // Si el correo falla, invalidar el código que no llegó al usuario.
      await admin
        .from("mfa_email_codes")
        .update({ used: true })
        .eq("user_id", user.id)
        .eq("code", code)
        .eq("used", false);

      console.error("No se pudo enviar el correo MFA.");

      return NextResponse.json(
        { error: "No se pudo enviar el código de verificación." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Código enviado a tu correo.",
      expiresIn: 600,
    });
  } catch (error: unknown) {
    console.error("Error interno al enviar el código MFA.");

    return NextResponse.json(
      { error: "Error interno al enviar el código de verificación." },
      { status: 500 }
    );
  }
}