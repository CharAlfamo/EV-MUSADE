
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
} from "react-feather";
import { createSupabaseClient } from "@/lib/supabase/client";

const ROLES_PERMITIDOS = [
  "ADMINISTRADORA",
  "PERSONAL_ADMINISTRATIVO",
  "PSICOLOGIA",
  "CONTABILIDAD",
];

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

const DIAS_SEMANA = ["L", "M", "X", "J", "V", "S", "D"];

function obtenerClaveFecha(fecha: Date) {
  const año = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");

  return `${año}-${mes}-${dia}`;
}

function obtenerFechaLarga(fecha: Date) {
  return new Intl.DateTimeFormat("es-CR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(fecha);
}

export default function DashboardPage() {
  const supabase = useMemo(() => createSupabaseClient(), []);
  const router = useRouter();

  const [ready, setReady] = useState(false);

  const [fechaActual] = useState(() => new Date());

  const [mesVisible, setMesVisible] = useState(
    () => new Date()
  );

  const [fechaSeleccionada, setFechaSeleccionada] = useState(
    () => new Date()
  );

  // Verificar sesión y permisos
  useEffect(() => {
    let cancelled = false;

    async function verificarAcceso() {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/auth");
        return;
      }

      const { data: perfil, error: perfilError } = await supabase
        .from("usuarios")
        .select("rol, estado, force_password_change")
        .eq("auth_user_id", user.id)
        .single();

      if (perfilError || !perfil) {
        router.replace("/auth");
        return;
      }

      if (perfil.force_password_change === true) {
        router.replace("/force-password-change");
        return;
      }

      if (perfil.estado !== "ACTIVO") {
        await supabase.auth.signOut();
        router.replace("/auth");
        return;
      }

      if (perfil.rol === "USUARIO_INVITADO") {
        router.replace("/portal-citas");
        return;
      }

      if (!ROLES_PERMITIDOS.includes(perfil.rol)) {
        router.replace("/auth");
        return;
      }

      if (!cancelled) {
        setReady(true);
      }
    }

    verificarAcceso();

    return () => {
      cancelled = true;
    };
  }, [router, supabase]);

  // Cambiar mes
  function cambiarMes(direccion: number) {
    const nuevaFecha = new Date(
      mesVisible.getFullYear(),
      mesVisible.getMonth() + direccion,
      1
    );

    setMesVisible(nuevaFecha);
    setFechaSeleccionada(nuevaFecha);
  }

  // Cambiar año
  function cambiarAño(direccion: number) {
    const nuevaFecha = new Date(
      mesVisible.getFullYear() + direccion,
      mesVisible.getMonth(),
      1
    );

    setMesVisible(nuevaFecha);
    setFechaSeleccionada(nuevaFecha);
  }

  // Regresar a la fecha actual
  function volverAHoy() {
    const hoy = new Date();

    setMesVisible(hoy);
    setFechaSeleccionada(hoy);
  }

  // Seleccionar un día
  function seleccionarFecha(fecha: Date) {
    setFechaSeleccionada(fecha);

    if (
      fecha.getMonth() !== mesVisible.getMonth() ||
      fecha.getFullYear() !== mesVisible.getFullYear()
    ) {
      setMesVisible(fecha);
    }
  }

  // Generar los días del calendario
  const diasCalendario = useMemo(() => {
    const año = mesVisible.getFullYear();
    const mes = mesVisible.getMonth();

    const primerDia = new Date(año, mes, 1);
    const ultimoDia = new Date(año, mes + 1, 0);

    // La semana comienza en lunes
    const espaciosIniciales = (primerDia.getDay() + 6) % 7;

    const totalCeldas =
      Math.ceil(
        (espaciosIniciales + ultimoDia.getDate()) / 7
      ) * 7;

    return Array.from({ length: totalCeldas }, (_, indice) => {
      return new Date(
        año,
        mes,
        indice - espaciosIniciales + 1
      );
    });
  }, [mesVisible]);

  const fechaSeleccionadaTexto = obtenerFechaLarga(
    fechaSeleccionada
  );

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--ss-bg)] text-[var(--ss-text3)] text-sm">
        Verificando sesión...
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">

      {/* Encabezado */}
      <div>
        <h1 className="text-2xl font-semibold text-[var(--ss-text)]">
          Calendario de actividades
        </h1>

        <p className="mt-1 text-sm text-[var(--ss-text3)]">
          Consulta las actividades y eventos programados de MUSADE.
        </p>
      </div>

      {/* Calendario */}
      <div className="rounded-2xl border border-[var(--ss-border)] bg-[var(--ss-card)] p-4 sm:p-6">

        {/* Encabezado y navegación */}
        <div className="flex flex-col gap-5 mb-6">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center rounded-xl bg-[var(--ss-bg)] p-2">
                <Calendar
                  size={22}
                  className="text-[var(--ss-primary)]"
                />
              </div>

              <div>
                <h2 className="text-lg font-semibold capitalize text-[var(--ss-text)]">
                  {MESES[mesVisible.getMonth()]}{" "}
                  {mesVisible.getFullYear()}
                </h2>

                <p className="text-xs text-[var(--ss-text3)]">
                  Calendario mensual
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={volverAHoy}
              className="rounded-lg border border-[var(--ss-border)] px-4 py-2 text-sm font-medium text-[var(--ss-text)] hover:bg-[var(--ss-bg)] transition-colors"
            >
              Hoy
            </button>

          </div>

          {/* Controles de mes y año */}
          <div className="flex flex-wrap items-center justify-between gap-4">

            {/* Navegación por meses */}
            <div className="flex items-center gap-3">

              <span className="text-xs font-semibold text-[var(--ss-text3)]">
                Mes
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => cambiarMes(-1)}
                  aria-label="Mes anterior"
                  title="Mes anterior"
                  className="rounded-lg border border-[var(--ss-border)] p-2 text-[var(--ss-text)] hover:bg-[var(--ss-bg)] transition-colors"
                >
                  <ChevronLeft size={18} />
                </button>

                <button
                  type="button"
                  onClick={() => cambiarMes(1)}
                  aria-label="Mes siguiente"
                  title="Mes siguiente"
                  className="rounded-lg border border-[var(--ss-border)] p-2 text-[var(--ss-text)] hover:bg-[var(--ss-bg)] transition-colors"
                >
                  <ChevronRight size={18} />
                </button>
              </div>

            </div>

            {/* Navegación por años */}
            <div className="flex items-center gap-3">

              <span className="text-xs font-semibold text-[var(--ss-text3)]">
                Año
              </span>

              <div className="flex items-center gap-2">

                <button
                  type="button"
                  onClick={() => cambiarAño(-1)}
                  aria-label="Año anterior"
                  title="Año anterior"
                  className="rounded-lg border border-[var(--ss-border)] p-2 text-[var(--ss-text)] hover:bg-[var(--ss-bg)] transition-colors"
                >
                  <ChevronLeft size={18} />
                </button>

                <span className="min-w-14 text-center text-base font-semibold text-[var(--ss-text)]">
                  {mesVisible.getFullYear()}
                </span>

                <button
                  type="button"
                  onClick={() => cambiarAño(1)}
                  aria-label="Año siguiente"
                  title="Año siguiente"
                  className="rounded-lg border border-[var(--ss-border)] p-2 text-[var(--ss-text)] hover:bg-[var(--ss-bg)] transition-colors"
                >
                  <ChevronRight size={18} />
                </button>

              </div>

            </div>
          </div>
        </div>

        {/* Días de la semana */}
        <div
          className="border-b border-[var(--ss-border)] mb-2"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
          }}
        >
          {DIAS_SEMANA.map((dia) => (
            <div
              key={dia}
              className="py-3 text-center text-xs font-semibold text-[var(--ss-text3)]"
            >
              {dia}
            </div>
          ))}
        </div>

        {/* Días del mes */}
        <div
          className="gap-1"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
            gridAutoRows: "minmax(90px, auto)",
          }}
        >
          {diasCalendario.map((fecha) => {
            const esMesActual =
              fecha.getMonth() === mesVisible.getMonth() &&
              fecha.getFullYear() === mesVisible.getFullYear();

            const esHoy =
              obtenerClaveFecha(fecha) ===
              obtenerClaveFecha(fechaActual);

            const estaSeleccionada =
              obtenerClaveFecha(fecha) ===
              obtenerClaveFecha(fechaSeleccionada);

            return (
              <button
                key={obtenerClaveFecha(fecha)}
                type="button"
                onClick={() => seleccionarFecha(fecha)}
                aria-label={obtenerFechaLarga(fecha)}
                aria-pressed={estaSeleccionada}
                className="w-full min-w-0 rounded-xl p-2 sm:p-3 text-left border transition-all duration-200"
                style={{
                  minHeight: "90px",
                  borderColor: estaSeleccionada
                    ? "#c8102e"
                    : "var(--ss-border)",
                  backgroundColor: estaSeleccionada
                    ? "rgba(200, 16, 46, 0.13)"
                    : !esMesActual
                      ? "var(--ss-bg)"
                      : "transparent",
                  opacity: esMesActual ? 1 : 0.55,
                }}
              >
                {/* Número del día */}
                <span
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-sm transition-colors"
                  style={{
                    backgroundColor:
                      esHoy && !estaSeleccionada
                        ? "#c8102e"
                        : "transparent",

                    color: !esMesActual
                      ? "#9CA3AF"
                      : estaSeleccionada
                        ? "#a50d26"
                        : esHoy
                          ? "#FFFFFF"
                          : "var(--ss-text)",

                    fontWeight:
                      esHoy || estaSeleccionada ? 700 : 400,
                  }}
                >
                  {fecha.getDate()}
                </span>

                {/* Indicador de hoy cuando también está seleccionado */}
                {esHoy && estaSeleccionada && (
                  <div className="mt-2">
                    <span
                      className="inline-block rounded-full"
                      style={{
                        width: "7px",
                        height: "7px",
                        backgroundColor: "#c8102e",
                      }}
                    />
                  </div>
                )}

              </button>
            );
          })}
        </div>

      </div>

      {/* Actividades de la fecha seleccionada */}
      <div className="rounded-2xl border border-[var(--ss-border)] bg-[var(--ss-card)] p-4 sm:p-6">

        <div className="flex items-center gap-2">
          <Calendar
            size={19}
            className="text-[var(--ss-primary)]"
          />

          <h2 className="text-lg font-semibold capitalize text-[var(--ss-text)]">
            {fechaSeleccionadaTexto}
          </h2>
        </div>

        <div className="mt-5 flex flex-col items-center justify-center py-8 text-center">

          <div className="rounded-full bg-[var(--ss-bg)] p-4 mb-3">
            <Calendar
              size={28}
              className="text-[var(--ss-text3)]"
            />
          </div>

          <p className="text-sm font-medium text-[var(--ss-text)]">
            No hay actividades programadas
          </p>

          <p className="mt-1 text-xs text-[var(--ss-text3)]">
            Las actividades y eventos de esta fecha aparecerán aquí.
          </p>

        </div>

      </div>

    </div>
  );
}
