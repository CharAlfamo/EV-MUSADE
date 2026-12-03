
import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const supabase = await createSupabaseServer();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr) {
      return NextResponse.json({ error: authErr.message }, { status: 401 });
    }

    if (!user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const admin = createSupabaseAdmin();

    const { data: perfil, error: perfilErr } = await admin
      .from("usuarios")
      .select("id_usuario, rol, estado, auth_user_id")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (perfilErr) {
      console.error("Error consultando perfil:", perfilErr.message);
      return NextResponse.json({ error: "No se pudo consultar el perfil." }, { status: 500 });
    }

    if (!perfil) {
      return NextResponse.json({ error: "Tu perfil no está configurado" }, { status: 403 });
    }

    if (perfil.estado !== "ACTIVO") {
      return NextResponse.json({ error: "Usuario inactivo" }, { status: 403 });
    }

    if (perfil.rol !== "ADMINISTRADORA") {
      return NextResponse.json({ error: "Sin permisos para consultar usuarios" }, { status: 403 });
    }

    const { data: usuarios, error } = await admin
      .from("usuarios")
      .select("id_usuario, nombre, correo, rol, estado, created_at")
      .order("id_usuario", { ascending: true });

    if (error) {
      console.error("Error consultando usuarios:", error.message);
      return NextResponse.json({ error: "No se pudieron consultar los usuarios." }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      isAdmin: true,
      perfil: {
        id_usuario: perfil.id_usuario,
        rol: perfil.rol,
      },
      usuarios: usuarios ?? [],
    });
  } catch (e: unknown) {
    console.error("Error interno en usuarios:", e);
    return NextResponse.json({ error: "Error interno al consultar usuarios." }, { status: 500 });
  }
}
