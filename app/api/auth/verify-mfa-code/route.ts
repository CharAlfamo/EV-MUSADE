import { NextResponse } from "next/server";
import {
  MFA_COOKIE,
  MFA_DURACION_SEGUNDOS,
  crearCookieMfa,
} from "@/lib/auth/mfa";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  try {
    const { code } = await req.json();

    if (!code || code.length !== 6) {
      return NextResponse.json(
        { error: "Código inválido" },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServer();
    const admin = createSupabaseAdmin();

    // Get authenticated user
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "No autenticado" },
        { status: 401 }
      );
    }

    // Último código vigente del usuario
    const { data: codeRecord, error: fetchError } = await admin
      .from("mfa_email_codes")
      .select("id, code, attempts")
      .eq("user_id", user.id)
      .eq("used", false)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fetchError) {
      console.error("Error fetching MFA code:", fetchError.message);
      return NextResponse.json(
        { error: "Error al verificar código" },
        { status: 500 }
      );
    }

    if (!codeRecord) {
      return NextResponse.json(
        { error: "El código venció. Solicita uno nuevo." },
        { status: 400 }
      );
    }

    // Límite de intentos (evita adivinar el código)
    if (codeRecord.attempts >= 5) {
      return NextResponse.json(
        { error: "Demasiados intentos. Solicita un nuevo código." },
        { status: 429 }
      );
    }

    if (codeRecord.code !== code) {
      await admin
        .from("mfa_email_codes")
        .update({ attempts: codeRecord.attempts + 1 })
        .eq("id", codeRecord.id);

      return NextResponse.json(
        { error: "Código incorrecto" },
        { status: 400 }
      );
    }

    // Mark code as used
    await admin
      .from("mfa_email_codes")
      .update({ used: true })
      .eq("id", codeRecord.id);

    // Get user profile
    const { data: perfil } = await admin
      .from("usuarios")
      .select("rol, estado")
      .eq("auth_user_id", user.id)
      .single();

    if (!perfil || perfil.estado !== "ACTIVO") {
      return NextResponse.json(
        { error: "Usuario inactivo" },
        { status: 403 }
      );
    }

    const res = NextResponse.json({
      success: true,
      rol: perfil.rol,
      message: "Verificación exitosa",
    });

    const valor = crearCookieMfa(user.id);

    if (!valor) {
      console.error("Falta MFA_SECRET (mínimo 32 caracteres).");
      return NextResponse.json(
        { error: "La verificación no está configurada." },
        { status: 503 }
      );
    }

    res.cookies.set(MFA_COOKIE, valor, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: MFA_DURACION_SEGUNDOS,
    });

    return res;
  } catch (error: any) {
    console.error("Verify MFA code error:", error);
    return NextResponse.json(
      { error: error.message || "Error interno" },
      { status: 500 }
    );
  }
}
