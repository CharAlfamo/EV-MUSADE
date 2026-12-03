
import { NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServer } from "@/lib/supabase/server";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  if (!id || isNaN(Number(id))) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  const admin = createSupabaseAdmin();

  // Verificar la sesión del usuario que realiza la acción.
  const supabase = await createSupabaseServer();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "No autorizado" },
      { status: 401 }
    );
  }

  // Obtener el perfil y comprobar que sea una administradora activa.
  const { data: actor, error: actorError } = await admin
    .from("usuarios")
    .select("id_usuario, rol, estado")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (
    actorError ||
    !actor ||
    actor.rol !== "ADMINISTRADORA" ||
    actor.estado !== "ACTIVO"
  ) {
    return NextResponse.json(
      { error: "No tienes permisos para realizar esta acción" },
      { status: 403 }
    );
  }

  // Buscar al usuario que se desea desactivar.
  const { data: target, error: targetError } = await admin
    .from("usuarios")
    .select("id_usuario, estado, rol")
    .eq("id_usuario", Number(id))
    .maybeSingle();

  if (targetError) {
    return NextResponse.json(
      { error: "No se pudo consultar el usuario" },
      { status: 500 }
    );
  }

  if (!target) {
    return NextResponse.json(
      { error: "El usuario no existe" },
      { status: 404 }
    );
  }

  if (target.estado !== "ACTIVO") {
    return NextResponse.json(
      { error: "El usuario ya está desactivado" },
      { status: 400 }
    );
  }

  // Evitar que la administradora desactive su propia cuenta.
  if (target.id_usuario === actor.id_usuario) {
    return NextResponse.json(
      { error: "No puedes desactivar tu propia cuenta" },
      { status: 400 }
    );
  }

  // Evitar que se desactive la última administradora activa.
  if (target.rol === "ADMINISTRADORA") {
    const { count, error: countError } = await admin
      .from("usuarios")
      .select("id_usuario", { count: "exact", head: true })
      .eq("rol", "ADMINISTRADORA")
      .eq("estado", "ACTIVO");

    if (countError) {
      return NextResponse.json(
        { error: "No se pudo verificar las administradoras activas" },
        { status: 500 }
      );
    }

    if (count !== null && count <= 1) {
      return NextResponse.json(
        { error: "No se puede desactivar la última administradora activa" },
        { status: 400 }
      );
    }
  }

  // Desactivación lógica: conservar la cuenta y toda su información.
  const { data: updated, error: updateError } = await admin
    .from("usuarios")
    .update({
      estado: "INACTIVO",
      updated_by: actor.id_usuario,
      updated_at: new Date().toISOString()
    })
    .eq("id_usuario", Number(id))
    .eq("estado", "ACTIVO")
    .select("id_usuario")
    .maybeSingle();

  if (updateError) {
    return NextResponse.json(
      { error: "No se pudo desactivar el usuario" },
      { status: 500 }
    );
  }

  if (!updated) {
    return NextResponse.json(
      { error: "El usuario ya no está activo o fue modificado" },
      { status: 409 }
    );
  }

  return NextResponse.json({ ok: true });
}
