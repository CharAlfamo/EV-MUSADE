import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!email) {
      return NextResponse.json(
        { error: "Email requerido" },
        { status: 400 }
      );
    }

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

    if (!siteUrl) {
      console.error("Falta configurar NEXT_PUBLIC_SITE_URL");
      return NextResponse.json(
        { error: "El servicio de recuperación no está configurado" },
        { status: 503 }
      );
    }

    const supabase = await createSupabaseServer();

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl}/auth`,
    });

    if (error) {
      console.error("ERROR SOLICITANDO RECUPERACIÓN:", error.message);

      return NextResponse.json(
        { error: "No se pudo solicitar la recuperación de contraseña" },
        { status: 500 }
      );
    }

    // Mensaje genérico para no revelar si el correo está registrado.
    return NextResponse.json({
      success: true,
      message:
        "Si existe una cuenta asociada a ese correo, recibirá instrucciones para recuperar el acceso.",
    });
  } catch (error: unknown) {
    console.error("ERROR EN RECUPERACIÓN DE CONTRASEÑA:", error);

    return NextResponse.json(
      { error: "Error interno" },
      { status: 500 }
    );
  }
}