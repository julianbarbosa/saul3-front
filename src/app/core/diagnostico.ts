import { environment } from '../../environments/environment';

type NivelDiagnostico = 'log' | 'info' | 'warn' | 'error' | 'debug';

/**
 * Única salida de diagnóstico de la aplicación.
 * En Quality y producción `enableDebugLogs` es falso y no escribe en la consola.
 * Solo acepta texto. Del error HTTP, si llega, usa el código de estado y nada más.
 */
export function diagnostico(nivel: NivelDiagnostico, mensaje: string, error?: unknown): void {
  if (!environment.enableDebugLogs) {
    return;
  }
  const estado = codigoHttp(error);
  const texto = estado === undefined ? mensaje : `${mensaje} HTTP ${estado}`;
  if (nivel === 'log') {
    console.log(texto);
    return;
  }
  if (nivel === 'info') {
    console.info(texto);
    return;
  }
  if (nivel === 'warn') {
    console.warn(texto);
    return;
  }
  if (nivel === 'debug') {
    console.debug(texto);
    return;
  }
  console.error(texto);
}

function codigoHttp(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('status' in error)) {
    return undefined;
  }
  const status = (error as { status: unknown }).status;
  return typeof status === 'number' ? status : undefined;
}
