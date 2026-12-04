import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/requireRole";
import {
  CAMPOS_OBLIGATORIOS,
  CAMPOS_OPCIONALES,
  PROVINCIAS,
  calcularEdad,
  normalizarIdentificacion,
} from "@/lib/expedientes/campos";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

// Contabilidad y usuarios invitados no tienen acceso a expedientes.
const ROLES_EXPEDIENTES = [
  "ADMINISTRADORA",
  "PERSONAL_ADMINISTRATIVO",
  "PSICOLOGIA",
] as const;

export async function GET() {
  try {
    const { error } = await requireRole(ROLES_EXPEDIENTES);

    if (error) return error;

    const admin = createSupabaseAdmin();

    const { data, error: queryError } = await admin
      .from("expedientes")
      // El listado solo necesita los datos para identificar cada expediente.
      .select(
        "id_expediente, identificacion, nombre, primer_apellido, segundo_apellido, fecha_nacimiento, provincia, canton, creado_en"
      )
      .order("creado_en", { ascending: false });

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
    const { perfil, error } = await requireRole(ROLES_EXPEDIENTES);

    if (error) return error;

    const body = await req.json();
    const texto = (campo: string) => String(body?.[campo] ?? "").trim();

    const registro: Record<string, string | boolean | number | null> = {};

    for (const campo of CAMPOS_OBLIGATORIOS) registro[campo] = texto(campo);
    for (const campo of CAMPOS_OPCIONALES) registro[campo] = texto(campo) || null;

    registro.identificacion = normalizarIdentificacion(texto("identificacion"));
    registro.ayuda_imas =
      typeof body?.ayuda_imas === "boolean" ? body.ayuda_imas : null;

    if (CAMPOS_OBLIGATORIOS.some((campo) => !registro[campo])) {
      return NextResponse.json(
        {
          error:
            "Identificación, nombre, primer apellido y fecha de nacimiento son obligatorios",
        },
        { status: 400 }
      );
    }

    const fecha = texto("fecha_nacimiento");

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || calcularEdad(fecha) === null) {
      return NextResponse.json(
        { error: "La fecha de nacimiento no es válida" },
        { status: 400 }
      );
    }

    if (
      registro.provincia &&
      !(PROVINCIAS as readonly string[]).includes(String(registro.provincia))
    ) {
      return NextResponse.json({ error: "Provincia no válida" }, { status: 400 });
    }

    registro.creado_por = perfil!.id_usuario;
    registro.actualizado_por = perfil!.id_usuario;

    const admin = createSupabaseAdmin();

    const { data, error: insertError } = await admin
      .from("expedientes")
      .insert(registro)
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

    const { error: bitacoraError } = await admin
      .from("bitacora_acciones")
      .insert({
        id_usuario: perfil!.id_usuario,
        tabla_afectada: "expedientes",
        id_registro: String(data.id_expediente),
        accion: "CREATE",
        datos_despues: data,
      });

    if (bitacoraError) {
      console.error("No se pudo registrar en bitácora:", bitacoraError.message);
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