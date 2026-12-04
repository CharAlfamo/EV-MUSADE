"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Shell } from "@/components/Shell";
import BitacoraSection from "@/components/configuracion/BitacoraSection";
import PerfilSection from "@/components/PerfilSection";


import {
  Users, Edit2, Trash2, RefreshCw, X,
} from "react-feather";

/* ─── types ─── */

export type RolUsuario =
  | "ADMINISTRADORA"
  | "PERSONAL_ADMINISTRATIVO"
  | "PSICOLOGIA"
  | "CONTABILIDAD"
  | "USUARIO_INVITADO"
  | "SIN_ROL";

export type EstadoUsuario = "ACTIVO" | "INACTIVO";

export type UsuarioSistema = {
  id: string;
  nombre: string;
  correo: string;
  rol: RolUsuario;
  estado: EstadoUsuario;
};

type Tab = "perfil" | "usuarios" | "bitacora";

/* ─── helpers ─── */

const rolesPermitidos: RolUsuario[] = [
  "ADMINISTRADORA",
  "PERSONAL_ADMINISTRATIVO",
  "PSICOLOGIA",
  "CONTABILIDAD",
  "USUARIO_INVITADO"
];

function rolDbToUi(rol: string | null): RolUsuario {
  // Un usuario sin rol válido no debe impedir que se muestre la lista.
  return rolesPermitidos.includes(rol as RolUsuario)
    ? (rol as RolUsuario)
    : "SIN_ROL";
}

function estadoDbToUi(estado: string): EstadoUsuario {
  return estado === "ACTIVO" ? "ACTIVO" : "INACTIVO";
}

function safeJson(text: string) {
  try { return text ? JSON.parse(text) : null; } catch { return null; }
}

const inputCls =
  "w-full rounded-xl px-3 py-2.5 text-sm bg-[var(--ss-input)] text-[var(--ss-text)] " +
  "border border-[var(--ss-border)] outline-none " +
  "focus:ring-2 focus:ring-[#3b5bb5]/25 focus:border-[#3b5bb5]/60 transition";

const cardCls =
  "rounded-2xl bg-[var(--ss-surface)] border border-[var(--ss-border)] shadow-sm";

/* ─── rol badge ─── */
function RolBadge({ rol }: { rol: RolUsuario }) {
  const etiquetas: Record<RolUsuario, string> = {
    ADMINISTRADORA: "Administradora",
    PERSONAL_ADMINISTRATIVO: "Personal administrativo",
    PSICOLOGIA: "Psicología",
    CONTABILIDAD: "Contabilidad",
    USUARIO_INVITADO: "Usuario invitado",
    SIN_ROL: "Sin rol"
  };

  const cls =
    rol === "ADMINISTRADORA"
      ? "bg-[#c8102e]/15 text-[#c8102e] border-[#c8102e]/30"
      : rol === "USUARIO_INVITADO"
      ? "bg-[#3b5bb5]/15 text-[var(--musade-azul-texto)] border-[#3b5bb5]/30"
      : "bg-[#3b5bb5]/15 text-[var(--musade-azul-texto)] border-[#3b5bb5]/30";

  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium border ${cls}`}>
      {etiquetas[rol]}
    </span>
  );
}

/* ═══════════════════════════════════════════════════════ */

export default function ConfiguracionPage() {
  const router      = useRouter();

  const [activeTab, setActiveTab] = useState<Tab>("perfil");

  /* users */
  const [usuarios, setUsuarios]           = useState<UsuarioSistema[]>([]);
  const [userSearch, setUserSearch]       = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<RolUsuario | "Todos">("Todos");
  const [editingUser, setEditingUser]     = useState<UsuarioSistema | null>(null);
  const [loadingUsers, setLoadingUsers]   = useState(false);
  const [usersErr, setUsersErr]           = useState<string | null>(null);
  const [noAuth, setNoAuth]               = useState(false);
  const [userModalError, setUserModalError] = useState<string | null>(null);

  /* ── load users ── */
  async function cargarUsuarios() {
    setLoadingUsers(true); setUsersErr(null); setNoAuth(false);
    try {
      const res  = await fetch("/api/admin/usuarios", { credentials: "include", cache: "no-store" });
      const text = await res.text();
      const json = safeJson(text);
      if (res.status === 401) { setNoAuth(true); setUsersErr(json?.error ?? "No autenticado."); return; }
      if (!res.ok) { setUsersErr(json?.error ?? "No se pudieron cargar usuarios."); return; }
      setUsuarios((json?.usuarios ?? []).map((u: any) => ({
        id: String(u.id_usuario),
        nombre: u.nombre ?? "",
        correo: u.correo ?? "",
        rol: rolDbToUi(u.rol),
        estado: estadoDbToUi(u.estado)
      })));
    } catch (error) {
      console.error("Error cargando usuarios:", error);
      setUsersErr("Error cargando usuarios.");
    }
    finally { setLoadingUsers(false); }
  }
  useEffect(() => { cargarUsuarios(); }, []);

  const filteredUsuarios = useMemo(() => {
    const s = userSearch.trim().toLowerCase();
    return usuarios.filter(u => {
      const matchSearch = !s || u.nombre.toLowerCase().includes(s) || u.correo.toLowerCase().includes(s);
      const matchRole   = userRoleFilter === "Todos" || u.rol === userRoleFilter;
      return matchSearch && matchRole;
    });
  }, [usuarios, userSearch, userRoleFilter]);

  /* ── user CRUD ── */
  async function saveUser(u: UsuarioSistema) {
    setUserModalError(null);

    if (!u.nombre.trim()) {
      setUserModalError("El nombre es obligatorio.");
      return;
    }

    if (!u.id || !/^\d+$/.test(u.id)) {
      setUserModalError("ID inválido");
      return;
    }

    const res = await fetch(`/api/admin/usuarios/${u.id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre: u.nombre,
        rol: u.rol,
        estado: u.estado
      })
    });

    const json = safeJson(await res.text());

    if (!res.ok) {
      setUserModalError(json?.error ?? "No se pudo actualizar el usuario.");
      return;
    }

    await cargarUsuarios();
    setEditingUser(null);
  }

  async function softDeleteUser(id: string) {
    if (!id || !/^\d+$/.test(id)) {
      setUserModalError("ID inválido");
      return;
    }

    setUserModalError(null);
    const res = await fetch(`/api/admin/usuarios/${id}/desactivar`, {
      method: "POST",
      credentials: "include"
    });
    const json = safeJson(await res.text());

    if (!res.ok) {
      setUsersErr(json?.error ?? "No se pudo desactivar.");
      return;
    }

    await cargarUsuarios();
    setEditingUser(null);
  }

  /* ── tabs config ── */
  const TABS: { id: Tab; label: string }[] = [
    { id: "perfil",         label: "Perfil" },
    { id: "usuarios",       label: "Usuarios" },
    { id: "bitacora",       label: "Bitácora" },
  ];

  return (
    <Shell>
      <h1 className="text-xl font-semibold mb-6 text-[var(--ss-text)]">Configuración</h1>

      {/* Tab bar */}
      <div className="flex gap-1 mb-6 border-b border-[var(--ss-border)] overflow-x-auto">
        {TABS.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap transition border-b-2 -mb-px ${
              activeTab === t.id
                ? "border-[#c8102e] text-[var(--ss-text)]"
                : "border-transparent text-[var(--ss-text3)] hover:text-[var(--ss-text2)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ═══════ PERFIL ═══════ */}
      {activeTab === "perfil" && <PerfilSection />}

      {/* ═══════ USUARIOS ═══════ */}
      {activeTab === "usuarios" && (
        <div className={cardCls + " p-6"}>
          <div className="flex items-center justify-between mb-5 gap-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--ss-text)] flex items-center gap-2">
                <Users size={16} className="text-[var(--musade-azul-texto)]" /> Gestión de usuarios
              </h2>
              <p className="text-[11px] text-[var(--ss-text3)] mt-0.5">Personal de MUSADE y usuarios invitados.</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button type="button" onClick={cargarUsuarios} className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ss-border)] px-3 py-2 text-xs text-[var(--ss-text2)] hover:bg-[var(--ss-overlay)] transition">
                <RefreshCw size={13} className={loadingUsers ? "animate-spin" : ""} /> Recargar
              </button>
              <button
                type="button"
                disabled
                title="La creación de usuarios se habilitará cuando esté listo el flujo seguro de alta."
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#c8102e] px-3 py-2 text-xs font-semibold text-white opacity-50 cursor-not-allowed"
              >
                Nuevo usuario (próximamente)
              </button>
            </div>
          </div>

          {usersErr && (
            <div className="rounded-xl bg-[#c8102e]/10 border border-[#c8102e]/25 px-4 py-2.5 text-xs text-[#c8102e] mb-4 flex items-center justify-between gap-3">
              <span>{usersErr}</span>
              {noAuth && <button type="button" onClick={() => router.push("/auth")} className="shrink-0 underline underline-offset-2">Iniciar sesión</button>}
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-3 mb-4">
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-xs font-medium text-[var(--ss-text2)] block">Buscar</label>
              <input value={userSearch} onChange={e => setUserSearch(e.target.value)} placeholder="Nombre o correo…" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--ss-text2)] block">Filtrar por rol</label>
              <select value={userRoleFilter} onChange={e => setUserRoleFilter(e.target.value as RolUsuario | "Todos")} className={inputCls}>
                <option value="Todos">Todos</option>
                <option value="ADMINISTRADORA">Administradora</option>
                <option value="PERSONAL_ADMINISTRATIVO">Personal administrativo</option>
                <option value="PSICOLOGIA">Psicología</option>
                <option value="CONTABILIDAD">Contabilidad</option>
                <option value="USUARIO_INVITADO">Usuario invitado</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--ss-border)]">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[var(--ss-raised)] text-[var(--ss-text3)] text-xs uppercase tracking-wide">
                  <th className="text-left px-4 py-3 font-medium">Nombre</th>
                  <th className="text-left px-4 py-3 font-medium">Correo</th>
                  <th className="text-left px-4 py-3 font-medium">Rol</th>
                  <th className="text-left px-4 py-3 font-medium">Estado</th>
                  <th className="text-right px-4 py-3 font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loadingUsers && (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-xs text-[var(--ss-text3)]">Cargando…</td></tr>
                )}
                {!loadingUsers && filteredUsuarios.map(u => (
                  <tr key={u.id} className="border-t border-[var(--ss-border)] hover:bg-[var(--ss-overlay)] transition">
                    <td className="px-4 py-3 text-[var(--ss-text)] font-medium whitespace-nowrap">{u.nombre}</td>
                    <td className="px-4 py-3 text-[var(--ss-text2)] whitespace-nowrap">{u.correo}</td>
                    <td className="px-4 py-3 whitespace-nowrap"><RolBadge rol={u.rol} /></td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium border ${u.estado === "ACTIVO" ? "bg-[#3b5bb5]/15 text-[var(--musade-azul-texto)] border-[#3b5bb5]/30" : "bg-[#c8102e]/15 text-[#c8102e] border-[#c8102e]/30"}`}>
                        {u.estado === "ACTIVO" ? "Activo" : "Inactivo"}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => { setUserModalError(null); setEditingUser({ ...u }); }} className="inline-flex items-center gap-1 rounded-lg border border-[var(--ss-border)] px-2.5 py-1.5 text-xs text-[var(--ss-text2)] hover:bg-[var(--ss-overlay)] transition">
                          <Edit2 size={12} /> Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => softDeleteUser(u.id)}
                          disabled={u.estado !== "ACTIVO"}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#c8102e]/30 bg-[#c8102e]/10 px-2.5 py-1.5 text-xs text-[#c8102e] hover:bg-[#c8102e]/20 transition disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#c8102e]/10"
                        >
                          <Trash2 size={12} /> Desactivar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!loadingUsers && filteredUsuarios.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-[var(--ss-text3)]">No hay usuarios que coincidan con los filtros.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══════ BITÁCORA ═══════ */}
      {activeTab === "bitacora" && <BitacoraSection />}

      {/* ═══════ USER MODAL ═══════ */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
          <div className="w-full max-w-lg rounded-2xl bg-[var(--ss-surface)] border border-[var(--ss-border)] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--ss-border)] flex items-center justify-between">
              <h3 className="text-[var(--ss-text)] font-semibold">Editar usuario</h3>
              <button type="button" onClick={() => { setEditingUser(null); setUserModalError(null); }} className="text-[var(--ss-text3)] hover:text-[var(--ss-text)] transition p-1 rounded-lg hover:bg-[var(--ss-overlay)]">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {userModalError && (
                <p className="text-sm text-[#c8102e] bg-[#c8102e]/10 border border-[#c8102e]/30 rounded-md px-3 py-2">
                  {userModalError}
                </p>
              )}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--ss-text2)] block">Nombre</label>
                <input value={editingUser.nombre} onChange={e => setEditingUser(p => p ? { ...p, nombre: e.target.value } : p)} className={inputCls} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--ss-text2)] block">Correo electrónico</label>
                <p className="rounded-xl px-3 py-2.5 text-sm bg-[var(--ss-raised)] text-[var(--ss-text2)] border border-[var(--ss-border)]">
                  {editingUser.correo}
                </p>
                <p className="text-[11px] text-[var(--ss-text3)]">
                  Para cambiar el correo será necesario completar el proceso de verificación correspondiente.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--ss-text2)] block">Rol</label>
                  <select value={editingUser.rol} onChange={e => setEditingUser(p => p ? { ...p, rol: e.target.value as RolUsuario } : p)} className={inputCls}>
                    <option value="SIN_ROL" disabled>Sin rol (elegí uno)</option>
                    <option value="ADMINISTRADORA">Administradora</option>
                    <option value="PERSONAL_ADMINISTRATIVO">Personal administrativo</option>
                    <option value="PSICOLOGIA">Psicología</option>
                    <option value="CONTABILIDAD">Contabilidad</option>
                    <option value="USUARIO_INVITADO">Usuario invitado</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--ss-text2)] block">Estado</label>
                  <select value={editingUser.estado} onChange={e => setEditingUser(p => p ? { ...p, estado: e.target.value as EstadoUsuario } : p)} className={inputCls}>
                    <option value="ACTIVO">Activo</option>
                    <option value="INACTIVO">Inactivo</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--ss-border)]">
                {editingUser.estado === "ACTIVO" && (
                  <button type="button" onClick={() => softDeleteUser(editingUser.id)} className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8102e]/35 bg-[#c8102e]/10 px-3 py-2 text-sm font-semibold text-[#c8102e] hover:bg-[#c8102e]/15 transition">
                    <Trash2 size={14} /> Desactivar
                  </button>
                )}
                <button type="button" onClick={() => saveUser(editingUser)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#24396f] hover:bg-[#1b2c57] px-4 py-2 text-sm font-semibold text-white transition">
                  Guardar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Shell>
  );
}
