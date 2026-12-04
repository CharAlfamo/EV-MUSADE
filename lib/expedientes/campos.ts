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

export const CAMPOS_OBLIGATORIOS = [
  "identificacion",
  "nombre",
  "primer_apellido",
  "fecha_nacimiento",
] as const;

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
