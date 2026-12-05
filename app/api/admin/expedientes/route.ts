import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/requireRole";
import {
  CAMPOS_OBLIGATORIOS,
  CAMPOS_OPCIONALES,
  ESCOLARIDADES,
  ESTADOS_CIVILES,
  PROVINCIAS,
  TIPOS_IDENTIFICACION,
  esOpcion,
  normalizarTexto,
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
        "id_expediente, codigo, estado, identificacion, nombre, primer_apellido, segundo_apellido, fecha_nacimiento, provincia, canton, creado_en"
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

    const tipo = texto("tipo_identificacion");
    const pendiente = body?.identificacion_pendiente === true;
    const sinDocumento = tipo === "SIN_DOCUMENTO";
    const identificacion = sinDocumento
      ? ""
      : normalizarIdentificacion(texto("identificacion"));

    // Si está pendiente de verificar, el tipo y el número pueden faltar.
    if (!pendiente && !esOpcion(TIPOS_IDENTIFICACION, tipo)) {
      return NextResponse.json(
        { error: "Indicá el tipo de identificación o marcala como pendiente" },
        { status: 400 }
      );
    }

    if (!pendiente && !sinDocumento && !identificacion) {
      return NextResponse.json(
        { error: "Falta el número de identificación" },
        { status: 400 }
      );
    }

    registro.tipo_identificacion = esOpcion(TIPOS_IDENTIFICACION, tipo) ? tipo : null;
    registro.identificacion = identificacion || null;
    registro.identificacion_pendiente = pendiente;
    registro.ayuda_imas =
      typeof body?.ayuda_imas === "boolean" ? body.ayuda_imas : null;

    if (CAMPOS_OBLIGATORIOS.some((campo) => !registro[campo])) {
      return NextResponse.json(
        { error: "El nombre y el primer apellido son obligatorios" },
        { status: 400 }
      );
    }

    const desconocida = body?.fecha_nacimiento_desconocida === true;
    const fecha = desconocida ? "" : texto("fecha_nacimiento");

    if (
      fecha &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || calcularEdad(fecha) === null)
    ) {
      return NextResponse.json(
        { error: "La fecha de nacimiento no es válida" },
        { status: 400 }
      );
    }

    registro.fecha_nacimiento = fecha || null;
    registro.fecha_nacimiento_desconocida = desconocida;

    if (
      (registro.estado_civil && !esOpcion(ESTADOS_CIVILES, registro.estado_civil)) ||
      (registro.escolaridad && !esOpcion(ESCOLARIDADES, registro.escolaridad))
    ) {
      return NextResponse.json(
        { error: "Estado civil o escolaridad no válidos" },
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

    // Posibles duplicados por nombre: se advierte, nunca se fusiona.
    if (body?.confirmar_duplicado !== true) {
      const clave = (x: { nombre: unknown; primer_apellido: unknown }) =>
        normalizarTexto(`${x.nombre} ${x.primer_apellido}`);
      const buscada = clave({
        nombre: registro.nombre,
        primer_apellido: registro.primer_apellido,
      });
      const posibles: string[] = [];

      for (let desde = 0; ; desde += 1000) {
        const { data: lote, error: loteError } = await admin
          .from("expedientes")
          .select("codigo, nombre, primer_apellido")
          .order("id_expediente")
          .range(desde, desde + 999);

        if (loteError) {
          console.error("Error al revisar duplicados:", loteError.message);
          return NextResponse.json(
            { error: "No se pudo revisar si el expediente ya existe" },
            { status: 500 }
          );
        }

        posibles.push(
          ...lote.filter((x) => clave(x) === buscada).map((x) => String(x.codigo))
        );

        if (lote.length < 1000) break;
      }

      if (posibles.length > 0) {
        return NextResponse.json(
          {
            error: `Ya hay expedientes con ese nombre y primer apellido: ${posibles.join(", ")}`,
            posibleDuplicado: true,
          },
          { status: 409 }
        );
      }
    }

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