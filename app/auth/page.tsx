
"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Sun, Moon } from "react-feather";
import { createSupabaseClient } from "@/lib/supabase/client";
import { useTheme } from "next-themes";

export default function AuthPage() {
  const router = useRouter();

  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createSupabaseClient();

      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (signInError) {
        if (signInError.message.includes("Email not confirmed")) {
          setError(
            "Por favor confirmá tu correo antes de iniciar sesión."
          );
          return;
        }

        setError(signInError.message);
        return;
      }

      const authUserId = data.user?.id;

      if (!authUserId) {
        setError("No se pudo validar el usuario.");
        return;
      }

      const { data: perfil, error: perfilError } = await supabase
        .from("usuarios")
        .select("rol, estado")
        .eq("auth_user_id", authUserId)
        .maybeSingle();

      if (perfilError) {
        await supabase.auth.signOut();
        setError(perfilError.message);
        return;
      }

      if (!perfil) {
        await supabase.auth.signOut();
        setError("Tu perfil no está configurado en el sistema.");
        return;
      }

      // Validar estado del usuario
      if (perfil.estado === "PENDIENTE") {
        await supabase.auth.signOut();
        setError(
          "Tu cuenta está pendiente de aprobación por parte de la administradora."
        );
        return;
      }

      if (perfil.estado !== "ACTIVO") {
        await supabase.auth.signOut();
        setError("Tu usuario está inactivo o bloqueado.");
        return;
      }

      // Validar roles permitidos en EV-MUSADE
    const rolesPermitidos = [
      "ADMINISTRADORA",
      "PERSONAL_ADMINISTRATIVO",
      "PSICOLOGIA",
      "CONTABILIDAD",
      "USUARIO_INVITADO",
    ];

      const rol = perfil.rol;

      if (typeof rol !== "string" || !rolesPermitidos.includes(rol)) {
        await supabase.auth.signOut();
        setError(
          "Tu cuenta todavía no tiene un rol asignado o no tiene permisos de acceso."
        );
        return;
      }

     localStorage.setItem("rol", rol);

      if (rol === "USUARIO_INVITADO") {
        router.push("/portal-citas");
      } else {
        router.push("/dashboard");
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al iniciar sesión."
      );
    } finally {
      setLoading(false);
    }
  }

  const inputCls =
    "w-full rounded-xl px-4 py-3 text-sm bg-[var(--ss-input)] text-[var(--ss-text)] " +
    "border border-[var(--ss-border)] outline-none placeholder:text-[var(--ss-text3)] " +
    "focus:border-[#24396f]/60 focus:ring-2 focus:ring-[#24396f]/20 transition";

  return (
    <div className="min-h-screen flex flex-col bg-[var(--ss-bg)]">

      {/* Botón de tema */}
      <button
        type="button"
        onClick={() =>
          setTheme(theme === "dark" ? "light" : "dark")
        }
        className="fixed top-4 right-4 z-50 p-2 rounded-xl bg-[var(--ss-surface)] border border-[var(--ss-border)] text-[var(--ss-text2)] hover:text-[var(--ss-text)] hover:bg-[var(--ss-raised)] transition shadow-sm"
        title={
          mounted
            ? theme === "dark"
              ? "Modo claro"
              : "Modo oscuro"
            : ""
        }
      >
        {mounted ? (
          theme === "dark" ? (
            <Sun size={16} />
          ) : (
            <Moon size={16} />
          )
        ) : (
          <Sun size={16} />
        )}
      </button>

      {/* Contenido principal */}
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm space-y-7">

          {/* Logo MUSADE */}
          <div className="flex justify-center">
            <div className="w-[120px] h-[120px] rounded-2xl overflow-hidden border border-[var(--ss-border)] shadow-md bg-white">
              <img
                src="/musade-logo.jpg"
                alt="Logo de MUSADE"
                className="w-full h-full object-contain rounded-2xl"
              />
            </div>
          </div>

          {/* Tarjeta de inicio de sesión */}
          <div className="rounded-2xl bg-[var(--ss-surface)] border border-[var(--ss-border)] shadow-sm p-7 space-y-5">

            <div className="text-center space-y-1">
              <h1 className="text-lg font-semibold text-[var(--ss-text)]">
                Bienvenido de vuelta
              </h1>

              <p className="text-sm text-[var(--ss-text2)]">
                Iniciá sesión en tu cuenta
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">

              {/* Correo electrónico */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--ss-text2)]">
                  Correo electrónico
                </label>

                <input
                  type="email"
                  className={inputCls}
                  placeholder="nombre@correo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              {/* Contraseña */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[var(--ss-text2)]">
                    Contraseña
                  </label>

                  <button
                    type="button"
                    onClick={() => router.push("/forgot-password")}
                    className="text-[11px] text-[var(--ss-text3)] hover:text-[var(--ss-text)] transition"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>

                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    className={inputCls + " pr-11"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute inset-y-0 right-0 flex items-center px-3.5 text-[var(--ss-text3)] hover:text-[var(--ss-text)] transition"
                  >
                    {showPassword ? (
                      <EyeOff size={16} />
                    ) : (
                      <Eye size={16} />
                    )}
                  </button>
                </div>
              </div>

              {/* Mensaje de error */}
              {error && (
                <div className="rounded-xl bg-[#c8102e]/10 border border-[#c8102e]/20 px-4 py-3">
                  <p className="text-xs text-[#c8102e] text-center">
                    {error}
                  </p>
                </div>
              )}

              {/* Botón de acceso */}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#24396f] hover:bg-[#1b2c57] disabled:opacity-60 text-white py-3 text-sm font-semibold transition-all duration-150 shadow-sm"
              >
                {loading ? "Entrando…" : "Entrar"}
              </button>

            </form>

            {/* Registro */}
            <p className="text-center text-xs text-[var(--ss-text3)]">
              ¿Nuevo en EV-MUSADE?{" "}
              <a
                href="/signup"
                className="font-medium text-[var(--ss-text2)] hover:text-[var(--ss-text)] underline underline-offset-2 transition"
              >
                Crear cuenta
              </a>
            </p>

          </div>
        </div>
      </div>

      {/* Pie de página */}
      <footer className="py-4 text-center text-[11px] text-[var(--ss-text3)]">
        © {new Date().getFullYear()} MUSADE · Todos los derechos reservados
      </footer>

    </div>
  );
}
