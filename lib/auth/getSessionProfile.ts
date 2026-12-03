
import { createSupabaseServer } from "@/lib/supabase/server";

export type RolMusade =
  | "ADMINISTRADORA"
  | "PERSONAL_ADMINISTRATIVO"
  | "PSICOLOGIA"
  | "CONTABILIDAD"
  | "USUARIO_INVITADO";

export type SessionProfile = {
  id_usuario: number;
  rol: RolMusade;
  estado: "ACTIVO";
  force_password_change: boolean;
};

const ROLES_VALIDOS: RolMusade[] = [
  "ADMINISTRADORA",
  "PERSONAL_ADMINISTRATIVO",
  "PSICOLOGIA",
  "CONTABILIDAD",
  "USUARIO_INVITADO",
];

export async function getSessionProfile(): Promise<SessionProfile | null> {
  try {
    const supabase = await createSupabaseServer();

    if (!supabase) {
      return null;
    }

    // 1. Obtener usuario autenticado
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    // 2. Consultar perfil de MUSADE
    const { data: perfil, error } = await supabase
      .from("usuarios")
      .select(
        "id_usuario, rol, estado, force_password_change"
      )
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (error || !perfil) {
      return null;
    }

    // 3. Validar estado de la cuenta
    if (perfil.estado !== "ACTIVO") {
      return null;
    }

    // 4. Validar rol
    if (!perfil.rol || !ROLES_VALIDOS.includes(perfil.rol as RolMusade)) {
      return null;
    }

    // 5. Devolver perfil validado
    return {
      id_usuario: perfil.id_usuario,
      rol: perfil.rol as RolMusade,
      estado: "ACTIVO",
      force_password_change: perfil.force_password_change,
    };

  } catch (error) {
    console.error("GET SESSION PROFILE ERROR:", error);
    return null;
  }
}
