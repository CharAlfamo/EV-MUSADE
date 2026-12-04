import { createServerClient } from "@supabase/ssr";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { MFA_COOKIE, cookieMfaValida, mfaActivo } from "@/lib/auth/mfa";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

// Páginas que se pueden ver sin iniciar sesión.
// Cada ruta /api debe además verificar sus propios permisos.
const RUTAS_PUBLICAS = [
  "/auth",
  "/signup",
  "/forgot-password",
  "/verify-email-mfa",
  "/force-password-change",
  "/_next",
  "/assets",
];

// Rutas de API que se usan antes de completar el código por correo.
const API_SIN_CODIGO = [
  "/api/auth/send-mfa-code",
  "/api/auth/verify-mfa-code",
  "/api/auth/forgot-password",
  "/api/auth/finalize-password-change",
  "/api/registro",
];

const ARCHIVOS_PUBLICOS = /\.(png|jpe?g|svg|webp|ico)$/;

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (
    pathname === "/" ||
    RUTAS_PUBLICAS.some((ruta) => pathname.startsWith(ruta)) ||
    API_SIN_CODIGO.includes(pathname) ||
    (!pathname.startsWith("/api/") && ARCHIVOS_PUBLICOS.test(pathname))
  ) {
    return NextResponse.next();
  }

  let res = NextResponse.next({ request: req });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (cookies) => {
          cookies.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          cookies.forEach(({ name, value, options }) =>
            res.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const esApi = pathname.startsWith("/api/");
  const faltaCodigo =
    !!user &&
    mfaActivo() &&
    !cookieMfaValida(req.cookies.get(MFA_COOKIE)?.value, user.id);

  if (esApi) {
    // Sin sesión, la propia ruta responde 401.
    return faltaCodigo
      ? NextResponse.json({ error: "Falta verificar el código" }, { status: 403 })
      : res;
  }

  if (!user) {
    return NextResponse.redirect(new URL("/auth", req.url));
  }

  if (faltaCodigo) {
    return NextResponse.redirect(new URL("/verify-email-mfa", req.url));
  }

  // El cambio de contraseña obligatorio tiene prioridad.
  const { data: perfil } = await createSupabaseAdmin()
    .from("usuarios")
    .select("force_password_change")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (perfil?.force_password_change === true) {
    return NextResponse.redirect(new URL("/force-password-change", req.url));
  }

  return res;
}
