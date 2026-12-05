// Campos de las secciones A (datos personales) y B (dirección) del expediente.

export const PROVINCIAS = [
  "San José",
  "Alajuela",
  "Cartago",
  "Heredia",
  "Guanacaste",
  "Puntarenas",
  "Limón",
] as const;

export const TIPOS_IDENTIFICACION = [
  ["CEDULA", "Cédula nacional"],
  ["DIMEX", "DIMEX"],
  ["PASAPORTE", "Pasaporte"],
  ["OTRO", "Otro documento"],
  ["SIN_DOCUMENTO", "Sin documento de identificación"],
] as const;

export const ESTADOS_CIVILES = [
  ["SOLTERA", "Soltera"],
  ["CASADA", "Casada"],
  ["DIVORCIADA", "Divorciada"],
  ["VIUDA", "Viuda"],
  ["UNION_LIBRE", "Unión libre"],
  ["OTRA", "Otra"],
] as const;

export const ESCOLARIDADES = [
  ["SIN_ESCOLARIDAD", "Sin escolaridad"],
  ["PRIMARIA_INCOMPLETA", "Primaria incompleta"],
  ["PRIMARIA_COMPLETA", "Primaria completa"],
  ["SECUNDARIA_INCOMPLETA", "Secundaria incompleta"],
  ["SECUNDARIA_COMPLETA", "Secundaria completa"],
  ["TECNICA", "Educación técnica"],
  ["UNIVERSITARIA_INCOMPLETA", "Universitaria incompleta"],
  ["UNIVERSITARIA_COMPLETA", "Universitaria completa"],
  ["OTRA", "Otra"],
  ["NO_INDICA", "No indica"],
] as const;

export const CAMPOS_OBLIGATORIOS = ["nombre", "primer_apellido"] as const;

export const CAMPOS_OPCIONALES = [
  "segundo_apellido",
  "nacionalidad",
  "estado_civil",
  "escolaridad",
  "ocupacion",
  "genero",
  "provincia",
  "canton",
  "distrito",
  "otras_senas",
] as const;

export function esOpcion(
  opciones: readonly (readonly [string, string])[],
  valor: unknown
) {
  return opciones.some(([codigo]) => codigo === valor);
}

/** Para comparar nombres sin importar tildes ni mayúsculas. */
export function normalizarTexto(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}

/** Evita duplicados como "1-1111-1111" y "111111111". */
export function normalizarIdentificacion(valor: string) {
  return valor.replace(/[\s-]/g, "").toUpperCase();
}

/** Edad en años cumplidos a partir de una fecha "AAAA-MM-DD". */
export function calcularEdad(fechaNacimiento: string, hoy = new Date()) {
  const [anio, mes, dia] = fechaNacimiento.split("-").map(Number);
  if (!anio || !mes || !dia) return null;

  const yaCumplio =
    hoy.getMonth() + 1 > mes ||
    (hoy.getMonth() + 1 === mes && hoy.getDate() >= dia);
  const edad = hoy.getFullYear() - anio - (yaCumplio ? 0 : 1);

  return edad >= 0 ? edad : null;
}
