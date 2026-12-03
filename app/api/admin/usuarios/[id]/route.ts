
import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

const rolesPermitidos = [
  "ADMINISTRADORA",
  "PERSONAL_ADMINISTRATIVO",
  "PSICOLOGIA",
  "CONTABILIDAD",
  "USUARIO_INVITADO"
];

const estadosPermitidos = ["ACTIVO", "INACTIVO"];

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  if (!id || !/^\d+$/.test(id) || Number(id) <= 0) {
    return NextResponse.json(
      { error: "ID inválido" },
      { status: 400 }
    );
  }

  // Verificar la sesión.
  const supabase = await createSupabaseServer();
  const { data: auth, error: authError } = await supabase.auth.getUser();

  if (authError || !auth.user) {
    return NextResponse.json(
      { error: "No autenticado" },
      { status: 401 }
    );
  }

  const admin = createSupabaseAdmin();

  // Comprobar que quien realiza la modificación sea administradora activa.
  const { data: actor, error: actorError } = await admin
    .from("usuarios")
    .select("id_usuario, rol, estado")
    .eq("auth_user_id", auth.user.id)
    .maybeSingle();

  if (
    actorError ||
    !actor ||
    actor.rol !== "ADMINISTRADORA" ||
    actor.estado !== "ACTIVO"
  ) {
    return NextResponse.json(
      { error: "No tienes permisos para modificar usuarios" },
      { status: 403 }
    );
  }

  // Obtener los datos actuales del usuario.
  const { data: target, error: targetError } = await admin
    .from("usuarios")
    .select("id_usuario, nombre, rol, estado")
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

  // Leer y validar los datos recibidos.
  let body;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Los datos enviados no son válidos" },
      { status: 400 }
    );
  }

  const nombre = body.nombre !== undefined
    ? body.nombre
    : target.nombre;

  const rol = body.rol !== undefined
    ? body.rol
    : target.rol;

  const estado = body.estado !== undefined
    ? body.estado
    : target.estado;

  if (
    typeof nombre !== "string" ||
    !nombre.trim() ||
    nombre.trim().length > 150
  ) {
    return NextResponse.json(
      { error: "El nombre no es válido" },
      { status: 400 }
    );
  }

  if (!rolesPermitidos.includes(rol)) {
    return NextResponse.json(
      { error: "El rol seleccionado no es válido" },
      { status: 400 }
    );
  }

  if (!estadosPermitidos.includes(estado)) {
    return NextResponse.json(
      { error: "El estado seleccionado no es válido" },
      { status: 400 }
    );
  }

  // Evitar que la administradora se quite sus propios permisos.
  if (
    target.id_usuario === actor.id_usuario &&
    (rol !== "ADMINISTRADORA" || estado !== "ACTIVO")
  ) {
    return NextResponse.json(
      { error: "No puedes quitarte tus propios permisos de administradora" },
      { status: 400 }
    );
  }

  // Evitar que el sistema se quede sin administradoras activas.
  const pierdePermisosAdmin =
    target.rol === "ADMINISTRADORA" &&
    target.estado === "ACTIVO" &&
    (rol !== "ADMINISTRADORA" || estado !== "ACTIVO");

  if (pierdePermisosAdmin) {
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
        { error: "Debe existir al menos una administradora activa" },
        { status: 400 }
      );
    }
  }

  // Actualizar únicamente los campos permitidos.
  const { data: updated, error: updateError } = await admin
    .from("usuarios")
    .update({
      nombre: nombre.trim(),
      rol,
      estado,
      updated_by: actor.id_usuario,
      updated_at: new Date().toISOString()
    })
    .eq("id_usuario", Number(id))
    .select("id_usuario")
    .maybeSingle();

  if (updateError) {
    return NextResponse.json(
      { error: "No se pudo actualizar el usuario" },
      { status: 500 }
    );
  }

  if (!updated) {
    return NextResponse.json(
      { error: "No se encontró el usuario para actualizar" },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true });
}
