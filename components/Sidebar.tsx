
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { useEffect, useState, useMemo } from "react";
import { useTheme } from "next-themes";
import { createSupabaseClient } from "@/lib/supabase/client";
import {
  Grid,
  Settings,
  LogOut,
  Sun,
  Moon,
  FileText,
} from "react-feather";

type Role =
  | "ADMINISTRADORA"
  | "PERSONAL_ADMINISTRATIVO"
  | "PSICOLOGIA"
  | "CONTABILIDAD"
  | "USUARIO_INVITADO";

const VALID_ROLES: Role[] = [
  "ADMINISTRADORA",
  "PERSONAL_ADMINISTRATIVO",
  "PSICOLOGIA",
  "CONTABILIDAD",
  "USUARIO_INVITADO",
];

type NavItem = {
  href: string;
  label: string;
  icon: React.ReactNode;
  roles?: Role[];
};

const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: <Grid size={18} />,
    roles: [
      "ADMINISTRADORA",
      "PERSONAL_ADMINISTRATIVO",
      "PSICOLOGIA",
      "CONTABILIDAD",
    ],
  },
  {
    href: "/expedientes",
    label: "Expedientes",
    icon: <FileText size={18} />,
    roles: [
      "ADMINISTRADORA",
      "PERSONAL_ADMINISTRATIVO",
      "PSICOLOGIA",
    ],
  },
  {
    href: "/configuracion",
    label: "Configuración",
    icon: <Settings size={18} />,
    roles: ["ADMINISTRADORA"],
  },
];

type SidebarProps = {
  mobileOpen?: boolean;
  onClose?: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
};

export function Sidebar({
  mobileOpen,
  onClose,
  collapsed,
  onToggleCollapse,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";

  const [mounted, setMounted] = useState(false);
  const [userRole, setUserRole] = useState<Role | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const res = await fetch("/api/auth/me", {
          cache: "no-store",
        });

        const json = await res.json();

        if (!res.ok || !json.ok || !json.data?.rol) {
          if (active) setUserRole(null);
          return;
        }

        const role = json.data.rol as Role;

        if (active) {
          setUserRole(
            VALID_ROLES.includes(role) ? role : null
          );
        }
      } catch (error) {
        console.error("Error al cargar el perfil:", error);

        if (active) {
          setUserRole(null);
        }
      }
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, []);

  const filteredNav = useMemo<NavItem[]>(() => {
    if (!userRole) return [];

    return NAV_ITEMS.filter(
      (item) => !item.roles || item.roles.includes(userRole)
    );
  }, [userRole]);

  async function logout() {
    try {
      const supabase = createSupabaseClient(true);
      await supabase.auth.signOut();
    } catch (error) {
      console.error("Error al cerrar sesión:", error);
    } finally {
      router.replace("/auth");
      router.refresh();
    }
  }

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div
        className={clsx(
          "flex items-center justify-center border-b border-[var(--ss-border)]",
          collapsed ? "px-2 py-4" : "px-5 py-4"
        )}
      >
        {collapsed ? (
          <div className="w-8 h-8 flex items-center justify-center text-xl font-bold select-none">
            M
          </div>
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src="/musade-logo.jpg"
            alt="MUSADE"
            style={{
              height: 56,
              width: "auto",
              objectFit: "contain",
            }}
          />
        )}
      </div>

      {/* Burger toggle */}
      <div
        className={clsx(
          "flex border-b border-[var(--ss-border)] py-2",
          collapsed ? "justify-center px-2" : "px-3"
        )}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? "Expandir" : "Colapsar"}
          className={clsx(
            "flex flex-col gap-[5px] p-2 rounded-lg text-[var(--ss-text2)] hover:bg-[var(--ss-overlay)] hover:text-[var(--ss-text)] transition",
            !collapsed && "w-full"
          )}
        >
          <span className="block w-[18px] h-[2px] rounded-full bg-current" />
          <span className="block w-[18px] h-[2px] rounded-full bg-current" />
          <span className="block w-[14px] h-[2px] rounded-full bg-current" />
        </button>
      </div>

      {/* Section label */}
      {!collapsed && (
        <div className="px-4 pt-4 pb-1 text-[10px] uppercase tracking-widest font-semibold text-[var(--ss-text3)]">
          Navegación
        </div>
      )}

      {/* Navigation */}
      <nav
        className={clsx(
          "flex-1 py-2 space-y-0.5 overflow-y-auto",
          collapsed ? "px-2" : "px-3"
        )}
      >
        {filteredNav.map((item) => {
          const active =
            pathname === item.href ||
            pathname.startsWith(item.href + "/");

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              title={collapsed ? item.label : undefined}
              className={clsx(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150",
                active
                  ? "bg-[#c8102e]/10 text-[#c8102e]"
                  : "text-[var(--ss-text2)] hover:bg-[var(--ss-overlay)] hover:text-[var(--ss-text)]",
                collapsed && "justify-center px-2"
              )}
            >
              <span className="shrink-0">{item.icon}</span>
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div
        className={clsx(
          "border-t border-[var(--ss-border)] py-3 space-y-1",
          collapsed ? "px-2" : "px-3"
        )}
      >
        {/* Role badge */}
        {!collapsed && userRole && (
          <div className="flex items-center justify-between px-3 py-1.5 mb-1">
            <span className="text-xs text-[var(--ss-text3)]">Rol</span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#c8102e] text-white tracking-wide">
              {userRole}
            </span>
          </div>
        )}

        {/* Theme toggle */}
        <button
          type="button"
          onClick={() => setTheme(isDark ? "light" : "dark")}
          title={
            mounted
              ? isDark
                ? "Modo claro"
                : "Modo oscuro"
              : undefined
          }
          className={clsx(
            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium w-full transition-all duration-150",
            "text-[var(--ss-text2)] hover:bg-[var(--ss-overlay)] hover:text-[var(--ss-text)]",
            collapsed && "justify-center px-2"
          )}
        >
          {mounted ? (
            isDark ? <Sun size={18} /> : <Moon size={18} />
          ) : (
            <span className="w-[18px] h-[18px]" />
          )}

          {!collapsed && (
            <span>
              {mounted
                ? isDark
                  ? "Modo claro"
                  : "Modo oscuro"
                : " "}
            </span>
          )}
        </button>

        {/* Logout */}
        <button
          type="button"
          onClick={logout}
          title={collapsed ? "Cerrar sesión" : undefined}
          className={clsx(
            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium w-full transition-all duration-150",
            "text-[var(--ss-text2)] hover:bg-[#c8102e]/10 hover:text-[#c8102e]",
            collapsed && "justify-center px-2"
          )}
        >
          <LogOut size={18} />
          {!collapsed && <span>Cerrar sesión</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside
        className={clsx(
          "hidden md:flex flex-col h-screen fixed top-0 left-0 z-30",
          "bg-ss-sidebar border-r border-[var(--ss-border)]",
          "transition-[width] duration-300 ease-in-out overflow-hidden",
          collapsed ? "w-[64px]" : "w-[220px]"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={onClose}
          />

          <aside className="relative w-[220px] h-full bg-ss-sidebar border-r border-[var(--ss-border)]">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
