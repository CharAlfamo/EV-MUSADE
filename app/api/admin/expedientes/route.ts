import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

async function requireAdmin() {
  const supabase = await createSupabaseServer();

  const { data: userData, error: authErr } =
    await supabase.auth.getUser();

  const user = userData?.user;

  if (authErr) {
    return {
      error: NextResponse.json(
        { error: authErr.message },
        { status: 401 }
      ),
    };
  }

  if (!user) {
    return {
      error: NextResponse.json(
        { error: "No autenticado" },
        { status: 401 }
      ),
    };
  }

  const { data: perfil, error: perfilErr } = await supabase
    .from("usuarios")
    .select("rol, estado, id_usuario")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (perfilErr) {
    return {
      error: NextResponse.json(
        { error: perfilErr.message },
        { status: 500 }
      ),
    };
  }

  if (!perfil) {
    return {
      error: NextResponse.json(
        { error: "Sin perfil" },
        { status: 403 }
      ),
    };
  }

  if (perfil.estado !== "ACTIVO") {
    return {
      error: NextResponse.json(
        { error: "Usuario inactivo" },
        { status: 403 }
      ),
    };
  }

  if (perfil.rol !== "ADMINISTRADORA") {
    return {
      error: NextResponse.json(
        { error: "Sin permisos" },
        { status: 403 }
      ),
    };
  }

  return { perfil };
}

export async function GET() {
  try {
    const { error } = await requireAdmin();

    if (error) return error;

    const admin = createSupabaseAdmin();

    const { data, error: queryError } = await admin
      .from("expedientes")
      .select("*")
      .order("creado_en", { ascending: false })
      .limit(50);

    if (queryError) {
      console.error("Error al consultar expedientes:", queryError);

      return NextResponse.json(
        { error: "No se pudieron consultar los expedientes" },
        { status: 500 }
      );
    }

    return NextResponse.json({ expedientes: data ?? [] });
  } catch (e: unknown) {
    const message =
      e instanceof Error ? e.message : "Error interno";

    console.error("Error en GET de expedientes:", message);

    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const { error } = await requireAdmin();

    if (error) return error;

    const body = await req.json();

    const identificacion = String(body.identificacion ?? "").trim();
    const nombre = String(body.nombre ?? "").trim();
    const primer_apellido = String(body.primer_apellido ?? "").trim();
    const fecha_nacimiento = String(body.fecha_nacimiento ?? "").trim();

    if (
      !identificacion ||
      !nombre ||
      !primer_apellido ||
      !fecha_nacimiento
    ) {
      return NextResponse.json(
        {
          error:
            "Identificación, nombre, primer apellido y fecha de nacimiento son obligatorios",
        },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdmin();

    const { data, error: insertError } = await admin
      .from("expedientes")
      .insert({
        identificacion,
        nombre,
        primer_apellido,
        fecha_nacimiento,
      })
      .select("*")
      .single();

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json(
          { error: "Ya existe un expediente con esa identificación" },
          { status: 409 }
        );
      }

      console.error("Error al crear expediente:", insertError);

      return NextResponse.json(
        { error: "No se pudo crear el expediente" },
        { status: 500 }
      );
    }

    return NextResponse.json({ expediente: data }, { status: 201 });
  } catch (e: unknown) {
    const message =
      e instanceof Error ? e.message : "Error interno";

    console.error("Error en POST de expedientes:", message);

    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}