
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseClient } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Confirmando tu correo electrónico...");

  useEffect(() => {
    let active = true;

    async function confirmEmail() {
      try {
        const supabase = createSupabaseClient();

        const { data, error } = await supabase.auth.getSession();

        if (error) {
          throw error;
        }

        if (!data.session) {
          throw new Error(
            "No se pudo confirmar la sesión. Intenta utilizar nuevamente el enlace de confirmación."
          );
        }

        if (active) {
          setMessage(
            "¡Correo confirmado correctamente! Ahora puedes iniciar sesión."
          );

          setTimeout(() => {
            router.replace("/auth?confirmed=1");
          }, 2000);
        }
      } catch (error) {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Ocurrió un error al confirmar el correo."
          );
        }
      }
    }

    confirmEmail();

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--ss-bg)] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--ss-border)] bg-[var(--ss-surface)] p-8 text-center shadow-sm">
        <div className="flex justify-center mb-5">
          <img
            src="/musade-logo.jpg"
            alt="Logo de MUSADE"
            className="w-24 h-24 rounded-xl object-contain bg-white"
          />
        </div>

        <h1 className="text-xl font-semibold text-[var(--ss-text)] mb-3">
          Confirmación de correo
        </h1>

        <p className="text-sm text-[var(--ss-text2)]">
          {message}
        </p>
      </div>
    </main>
  );
}
