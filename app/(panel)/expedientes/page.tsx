"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus, Search, X } from "react-feather";
import {
  ESCOLARIDADES,
  ESTADOS_CIVILES,
  PROVINCIAS,
  TIPOS_IDENTIFICACION,
  calcularEdad,
} from "@/lib/expedientes/campos";

type Expediente = {
  id_expediente: number;
  codigo: string;
  estado: string;
  identificacion: string | null;
  nombre: string;
  primer_apellido: string;
  segundo_apellido: string | null;
  fecha_nacimiento: string | null;
  provincia: string | null;
  canton: string | null;
  creado_en: string;
};

const FORM_VACIO = {
  tipo_identificacion: "",
  identificacion: "",
  nombre: "",
  primer_apellido: "",
  segundo_apellido: "",
  fecha_nacimiento: "",
  nacionalidad: "",
  estado_civil: "",
  escolaridad: "",
  ocupacion: "",
  genero: "",
  ayuda_imas: "",
  provincia: "",
  canton: "",
  distrito: "",
  otras_senas: "",
};

type Campo = keyof typeof FORM_VACIO;
const MARCAS_VACIAS = { identificacion_pendiente: false, fecha_nacimiento_desconocida: false };

const inputCls =
  "w-full rounded-xl px-3 py-2.5 text-sm bg-[var(--ss-input)] text-[var(--ss-text)] " +
  "border border-[var(--ss-border)] outline-none focus:border-[#3b5bb5]/60 focus:ring-2 focus:ring-[#3b5bb5]/20";
const cardCls =
  "rounded-2xl bg-[var(--ss-surface)] border border-[var(--ss-border)] p-5 space-y-4";
const botonCls =
  "inline-flex items-center gap-2 rounded-xl bg-[#24396f] hover:bg-[#1b2c57] text-white px-4 py-2.5 text-sm font-semibold disabled:opacity-50";

const normalizar = (texto: string) =>
  texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function ExpedientesPage() {
  const [expedientes, setExpedientes] = useState<Expediente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorLista, setErrorLista] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  const [errorForm, setErrorForm] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [marcas, setMarcas] = useState(MARCAS_VACIAS);
  const [duplicado, setDuplicado] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setErrorLista("");
    try {
      const res = await fetch("/api/admin/expedientes", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setExpedientes(json.expedientes);
    } catch (e) {
      setErrorLista(
        e instanceof Error && e.message
          ? e.message
          : "No se pudieron cargar los expedientes"
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  function cerrarFormulario() {
    setAbierto(false);
    setForm(FORM_VACIO);
    setMarcas(MARCAS_VACIAS);
    setDuplicado(false);
    setErrorForm("");
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setErrorForm("");
    try {
      const res = await fetch("/api/admin/expedientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          ...marcas,
          // El segundo clic confirma que no es la misma persona.
          confirmar_duplicado: duplicado,
          ayuda_imas: form.ayuda_imas === "" ? null : form.ayuda_imas === "si",
        }),
      });
      const json = await res.json();
      setDuplicado(json.posibleDuplicado === true);
      if (!res.ok) throw new Error(json.error);
      cerrarFormulario();
      setAviso("Expediente creado.");
      await cargar();
    } catch (err) {
      setErrorForm(
        err instanceof Error && err.message
          ? err.message
          : "No se pudo crear el expediente"
      );
    } finally {
      setGuardando(false);
    }
  }

  const filtro = normalizar(busqueda.trim());
  const filtrados = expedientes.filter((x) =>
    normalizar(
      `${x.codigo} ${x.identificacion ?? ""} ${x.nombre} ${x.primer_apellido} ${x.segundo_apellido ?? ""}`
    ).includes(filtro)
  );

  function entrada(campo: Campo, etiqueta: string, extra?: { type?: string; required?: boolean; disabled?: boolean }) {
    return (
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-[var(--ss-text2)]">
          {etiqueta}
          {extra?.required && <span className="text-[#c8102e]"> *</span>}
        </span>
        <input
          type={extra?.type ?? "text"}
          required={extra?.required}
          disabled={extra?.disabled}
          value={form[campo]}
          onChange={(e) => {
            setDuplicado(false);
            setForm({ ...form, [campo]: e.target.value });
          }}
          className={`${inputCls} disabled:opacity-50`}
        />
      </label>
    );
  }

  function selector(campo: Campo, etiqueta: string, opciones: readonly (readonly [string, string])[]) {
    return (
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-[var(--ss-text2)]">{etiqueta}</span>
        <select
          value={form[campo]}
          onChange={(e) => setForm({ ...form, [campo]: e.target.value })}
          className={inputCls}
        >
          <option value="">Sin indicar</option>
          {opciones.map(([valor, texto]) => (
            <option key={valor} value={valor}>{texto}</option>
          ))}
        </select>
      </label>
    );
  }

  function casilla(marca: keyof typeof MARCAS_VACIAS, etiqueta: string) {
    return (
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={marcas[marca]}
          onChange={(e) => {
            setMarcas({ ...marcas, [marca]: e.target.checked });
            if (marca === "fecha_nacimiento_desconocida" && e.target.checked) {
              setForm({ ...form, fecha_nacimiento: "" });
            }
          }}
        />
        {etiqueta}
      </label>
    );
  }

  const edad = calcularEdad(form.fecha_nacimiento);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Expedientes</h1>
        {!abierto && (
          <button type="button" className={botonCls} onClick={() => { setAviso(""); setAbierto(true); }}>
            <Plus size={16} /> Nuevo expediente
          </button>
        )}
      </div>

      {aviso && <p className="text-sm text-[var(--musade-azul-texto)]">{aviso}</p>}

      {abierto ? (
        <form onSubmit={guardar} className="space-y-4">
          <section className={cardCls}>
            <h2 className="text-sm font-semibold text-[var(--musade-azul-texto)]">A. Datos personales</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {selector("tipo_identificacion", "Tipo de identificación", TIPOS_IDENTIFICACION)}
              {entrada("identificacion", "Número de identificación", {
                disabled: form.tipo_identificacion === "SIN_DOCUMENTO",
              })}
              {casilla("identificacion_pendiente", "Identificación pendiente de verificar")}
              {entrada("nombre", "Nombre", { required: true })}
              {entrada("primer_apellido", "Primer apellido", { required: true })}
              {entrada("segundo_apellido", "Segundo apellido")}
              {entrada("fecha_nacimiento", "Fecha de nacimiento", {
                type: "date",
                disabled: marcas.fecha_nacimiento_desconocida,
              })}
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--ss-text2)]">Edad</span>
                <p className="px-3 py-2.5 text-sm">{edad === null ? "—" : `${edad} años`}</p>
              </div>
              {casilla("fecha_nacimiento_desconocida", "Fecha de nacimiento desconocida")}
              {entrada("nacionalidad", "Nacionalidad")}
              {selector("estado_civil", "Estado civil", ESTADOS_CIVILES)}
              {selector("escolaridad", "Escolaridad", ESCOLARIDADES)}
              {entrada("ocupacion", "Ocupación")}
              {entrada("genero", "Género")}
              {selector("ayuda_imas", "¿Recibe ayuda del IMAS?", [["si", "Sí"], ["no", "No"]])}
            </div>
          </section>

          <section className={cardCls}>
            <h2 className="text-sm font-semibold text-[var(--musade-azul-texto)]">B. Dirección y ubicación</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {selector("provincia", "Provincia", PROVINCIAS.map((p) => [p, p] as const))}
              {entrada("canton", "Cantón")}
              {entrada("distrito", "Distrito")}
            </div>
            {entrada("otras_senas", "Otras señas")}
          </section>

          {errorForm && <p className="text-sm text-[#c8102e]">{errorForm}</p>}

          <div className="flex gap-3">
            <button type="submit" className={botonCls} disabled={guardando}>
              {guardando ? "Guardando…" : duplicado ? "Es otra persona, guardar" : "Guardar expediente"}
            </button>
            <button type="button" onClick={cerrarFormulario} disabled={guardando}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--ss-border-md)] px-4 py-2.5 text-sm">
              <X size={16} /> Cancelar
            </button>
          </div>
        </form>
      ) : (
        <section className={cardCls}>
          <div className="relative">
            <Search size={16} className="absolute left-3 top-3 text-[var(--ss-text3)]" />
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por código, identificación o nombre…"
              aria-label="Buscar expedientes"
              className={`${inputCls} pl-9`}
            />
          </div>

          {errorLista ? (
            <p className="text-sm text-[#c8102e]">{errorLista}</p>
          ) : cargando ? (
            <p className="text-sm text-[var(--ss-text2)]">Cargando…</p>
          ) : filtrados.length === 0 ? (
            <p className="text-sm text-[var(--ss-text2)]">
              {expedientes.length === 0 ? "Todavía no hay expedientes." : "No hay resultados."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[var(--ss-text3)]">
                    <th className="py-2 pr-4">Código</th>
                    <th className="py-2 pr-4">Identificación</th>
                    <th className="py-2 pr-4">Nombre</th>
                    <th className="py-2 pr-4">Edad</th>
                    <th className="py-2 pr-4">Ubicación</th>
                    <th className="py-2 pr-4">Creado</th>
                    <th className="py-2">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {filtrados.map((x) => (
                    <tr key={x.id_expediente} className="border-t border-[var(--ss-border)]">
                      <td className="py-3 pr-4">{x.codigo}</td>
                      <td className="py-3 pr-4">{x.identificacion ?? "—"}</td>
                      <td className="py-3 pr-4 font-medium">
                        {[x.nombre, x.primer_apellido, x.segundo_apellido].filter(Boolean).join(" ")}
                      </td>
                      <td className="py-3 pr-4">{calcularEdad(x.fecha_nacimiento ?? "") ?? "—"}</td>
                      <td className="py-3 pr-4">{[x.canton, x.provincia].filter(Boolean).join(", ") || "—"}</td>
                      <td className="py-3 pr-4">{new Date(x.creado_en).toLocaleDateString("es-CR")}</td>
                      <td className="py-3">{x.estado === "CERRADO" ? "Cerrado" : "Activo"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
