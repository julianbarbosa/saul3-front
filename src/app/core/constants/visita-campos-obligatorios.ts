/**
 * Utilidades de los campos del formulario de visita.
 *
 * Qué campo es obligatorio lo decide la base de datos (columna `itemvisita.requerido`),
 * que el API envía en cada campo como `requerido`. Aquí ya no hay listas de obligatorios.
 *
 * `normalizarNombreCampo` se usa para reconocer campos por su nombre
 * (p. ej. barrio → código de barrio y comuna en gestión de visitas).
 */

/** Palabras que no aportan al nombre del campo y se ignoran al comparar. */
const PALABRAS_VACIAS: ReadonlySet<string> = new Set([
  'a',
  'al',
  'de',
  'del',
  'el',
  'en',
  'la',
  'las',
  'los',
  'o',
  'y',
]);

/**
 * Normaliza un nombre de campo para comparación:
 * sin tildes, minúsculas, solo alfanuméricos, sin palabras vacías y espacios simples.
 */
export function normalizarNombreCampo(texto: string | null | undefined): string {
  if (!texto) {
    return '';
  }
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((palabra) => palabra.length > 0 && !PALABRAS_VACIAS.has(palabra))
    .join(' ');
}

/** Interpreta la marca `requerido` que pueda enviar el API (true, 1, '1', 'true', 'si'). */
export function esMarcaRequerido(valor: unknown): boolean {
  if (typeof valor === 'boolean') {
    return valor;
  }
  if (typeof valor === 'number') {
    return valor === 1;
  }
  if (typeof valor === 'string') {
    return ['1', 'true', 'si', 'sí'].includes(valor.trim().toLowerCase());
  }
  return false;
}
