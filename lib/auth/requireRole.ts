import { NextResponse } from "next/server";
import type { RolMusade } from "@/lib/auth/getSessionProfile";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServer } from "@/lib/supabase/server";

function sinAcceso(error: string, status: number) {
  return { perfil: null, error: NextResponse.json({ error }, { status }) };
}

/**
 * Verifica, para una ruta de API, que haya sesión, que la cuenta esté activa
 * y que su rol esté entre los permitidos.
 */
export async function requireRole(rolesPermitidos: readonly RolMusade[]) {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return sinAcceso("No autenticado", 401);

  const { data: perfil, error } = await createSupabaseAdmin()
    .from("usuarios")
    .select("id_usuario, rol, estado")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Error al verificar permisos:", error.message);
    return sinAcceso("No se pudieron verificar los permisos", 500);
  }

  if (
    !perfil ||
    perfil.estado !== "ACTIVO" ||
    !rolesPermitidos.includes(perfil.rol as RolMusade)
  ) {
    return sinAcceso("Sin permisos", 403);
  }

  return {
    perfil: { id_usuario: perfil.id_usuario as number, rol: perfil.rol as RolMusade },
    error: null,
  };
}
