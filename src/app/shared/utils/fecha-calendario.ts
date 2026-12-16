/**
 * Conversión entre el texto de app-calendario («dd/mm/aaaa») y la fecha ISO («aaaa-mm-dd»)
 * que usan los formularios y el backend.
 */

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const CALENDARIO = /^(\d{2})\/(\d{2})\/(\d{4})$/;

/** «2026-10-20» → «20/10/2026». Si no es una fecha ISO, devuelve ''. */
export function isoACalendario(iso: string | null | undefined): string {
  const partes = (iso ?? '').trim().match(ISO);
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : '';
}

/**
 * «20/10/2026» → «2026-10-20». Texto vacío → ''.
 * `null` si todavía no es una fecha completa y válida (el usuario sigue escribiendo).
 */
export function calendarioAIso(texto: string | null | undefined): string | null {
  const limpio = (texto ?? '').trim();
  if (limpio === '') {
    return '';
  }
  const partes = limpio.match(CALENDARIO);
  if (!partes) {
    return null;
  }
  const [, dia, mes, anio] = partes;
  const fecha = new Date(Number(anio), Number(mes) - 1, Number(dia));
  const existe =
    fecha.getFullYear() === Number(anio) &&
    fecha.getMonth() === Number(mes) - 1 &&
    fecha.getDate() === Number(dia);
  return existe ? `${anio}-${mes}-${dia}` : null;
}
