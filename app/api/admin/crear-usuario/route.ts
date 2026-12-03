import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { Resend } from "resend";

import { createSupabaseServer } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import {
  getAccessProvisioningEmailHTML,
  getAccessProvisioningEmailText,
} from "@/lib/emails/accessProvisioningEmail";
import { translateAuthError } from "@/lib/authErrors";

export const runtime = "nodejs";

const ROLES_VALIDOS = [
  "ADMINISTRADORA",
  "PERSONAL_ADMINISTRATIVO",
  "PSICOLOGIA",
  "CONTABILIDAD",
  "USUARIO_INVITADO",
] as const;

type RolMusade = (typeof ROLES_VALIDOS)[number];

function generateTempPassword() {
  return randomBytes(12).toString("base64url");
}

export async function POST(req: Request) {
  try {
    const resendApiKey = process.env.RESEND_API_KEY;

    if (!resendApiKey) {
      return NextResponse.json(
        { error: "El servicio de correo no está configurado" },
        { status: 503 }
      );
    }

    const resend = new Resend(resendApiKey);

    const supabase = await createSupabaseServer();
    const admin = createSupabaseAdmin();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "No autenticado" },
        { status: 401 }
      );
    }

    const { data: perfil, error: perfilErr } = await admin
      .from("usuarios")
      .select("rol, admin_nivel, id_usuario, estado")
      .eq("auth_user_id", user.id)
      .single();

    if (
      perfilErr ||
      !perfil ||
      perfil.rol !== "ADMINISTRADORA" ||
      perfil.estado !== "ACTIVO"
    ) {
      return NextResponse.json(
        { error: "Sin permisos" },
        { status: 403 }
      );
    }

    const body = await req.json();

    const nombre =
      typeof body.nombre === "string" ? body.nombre.trim() : "";
    const correo =
      typeof body.correo === "string" ? body.correo.trim().toLowerCase() : "";
    const rol = body.rol as RolMusade;
    const admin_nivel =
      typeof body.admin_nivel === "string" ? body.admin_nivel : null;

    if (!nombre || !correo || !rol) {
      return NextResponse.json(
        { error: "Datos incompletos" },
        { status: 400 }
      );
    }

    if (!ROLES_VALIDOS.includes(rol)) {
      return NextResponse.json(
        { error: "El rol indicado no es válido" },
        { status: 400 }
      );
    }

    const tempPassword = generateTempPassword();

    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email: correo,
        password: tempPassword,
        email_confirm: true,
      });

    if (createErr || !created?.user) {
      return NextResponse.json(
        {
          error: translateAuthError(
            createErr?.message,
            "Error creando usuario"
          ),
        },
        { status: 500 }
      );
    }

    const { error: insertErr } = await admin.from("usuarios").insert({
      nombre,
      correo,
      rol,
      admin_nivel: rol === "ADMINISTRADORA" ? admin_nivel : null,
      estado: "ACTIVO",
      auth_user_id: created.user.id,
      force_password_change: true,
      temp_password: true,
      created_by: perfil.id_usuario,
      updated_by: perfil.id_usuario,
    });

    if (insertErr) {
      return NextResponse.json(
        { error: "No se pudo guardar el perfil del usuario" },
        { status: 500 }
      );
    }

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

    if (!siteUrl) {
      return NextResponse.json(
        {
          error:
            "El usuario fue creado, pero falta configurar la URL del sitio para enviar el acceso",
        },
        { status: 500 }
      );
    }

    const loginUrl = `${siteUrl}/auth`;

    const { error: emailErr } = await resend.emails.send({
      from: "MUSADE <noreply@thegreatestdev.org>",
      to: correo,
      subject: "Acceso a tu cuenta de MUSADE",
      html: getAccessProvisioningEmailHTML({
        userName: nombre,
        tempPassword,
        loginUrl,
      }),
      text: getAccessProvisioningEmailText({
        userName: nombre,
        tempPassword,
        loginUrl,
      }),
    });

    if (emailErr) {
      console.error("ERROR ENVIANDO CORREO DE ACCESO:", emailErr);

      return NextResponse.json(
        {
          error:
            "El usuario fue creado, pero no se pudo enviar el correo de acceso",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    console.error("ERROR CREANDO USUARIO:", error);

    return NextResponse.json(
      { error: "Error interno al crear el usuario" },
      { status: 500 }
    );
  }
}