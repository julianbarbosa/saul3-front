/**
 * Convierte fechas del API a `Date`. Si llega solo la fecha usa las 12:00 para evitar
 * que la zona horaria la mueva al día anterior.
 */
export function convertirAFecha(valor: string | null | undefined): Date | null {
  if (!valor) return null;
  const normalizado = valor.includes('T')
    ? valor
    : valor.includes(' ')
      ? valor.replace(' ', 'T')
      : `${valor}T12:00:00`;
  const fecha = new Date(normalizado);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}
