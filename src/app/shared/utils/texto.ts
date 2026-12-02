/** Indica si `texto` supera `limite` caracteres. */
export function excedeLimiteTexto(texto: string | null | undefined, limite: number): boolean {
  return (texto?.length ?? 0) > limite;
}

/** Recorta `texto` a `limite` caracteres, sin dejar espacios al final. */
export function recortarTexto(texto: string | null | undefined, limite: number): string {
  if (!texto) return '';
  return excedeLimiteTexto(texto, limite) ? texto.slice(0, limite).trimEnd() : texto;
}
