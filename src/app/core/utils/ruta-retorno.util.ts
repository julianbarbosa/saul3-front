import { RUTA_INICIO } from '../constants/rutas';

/**
 * Devuelve `retorno` solo si es una ruta interna (`/algo`); descarta URLs externas, `//host`,
 * `/\host` y caracteres de control para evitar un open redirect. En otro caso, la ruta de inicio.
 */
export function rutaRetornoSegura(retorno: string | null | undefined): string {
  const esInterna = !!retorno && /^\/(?![/\\])[^\u0000-\u001f\u007f]*$/.test(retorno);
  return esInterna ? retorno : RUTA_INICIO;
}
