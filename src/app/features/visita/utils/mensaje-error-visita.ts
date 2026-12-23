import { HttpErrorResponse } from '@angular/common/http';

/**
 * Mensajes de error de la gestión de la visita: siempre dicen por qué no se pudo.
 *
 * - El motivo que envía saul3 (`msg`): reglas del negocio (estado, permiso, barrio y comuna…),
 *   visita bloqueada por otra persona, sin conexión a la base de datos o código de referencia.
 * - Los errores de validación de Laravel (422 con `errors`): todos los motivos, en español.
 * - Fallas que no llegan a saul3: sin conexión, sesión vencida, sin permiso, servidor sin respuesta.
 *
 * `porDefecto` dice qué no se pudo hacer: «No fue posible firmar la visita.»
 */
export function mensajeErrorVisita(error: unknown, porDefecto: string): string {
  if (!(error instanceof HttpErrorResponse)) {
    return `${porDefecto} ${MENSAJE_REINTENTAR}`;
  }
  if (error.status === 0) {
    return `${porDefecto} No hay conexión con el servidor. Revise su conexión e intente de nuevo.`;
  }
  return motivoDeRespuesta(error, error.error) ?? `${porDefecto} ${motivoPorEstado(error.status)}`;
}

/** Igual que `mensajeErrorVisita`, pero también lee el motivo cuando el error llega como Blob (descargas y PDF). */
export async function mensajeErrorVisitaBlob(error: unknown, porDefecto: string): Promise<string> {
  if (!(error instanceof HttpErrorResponse) || !(error.error instanceof Blob)) {
    return mensajeErrorVisita(error, porDefecto);
  }
  let cuerpo: unknown = null;
  try {
    cuerpo = JSON.parse(await error.error.text());
  } catch {
    // El cuerpo no es JSON: se usa el motivo según el estado HTTP.
  }
  return motivoDeRespuesta(error, cuerpo) ?? `${porDefecto} ${motivoPorEstado(error.status)}`;
}

export const MENSAJE_REINTENTAR = 'Intente de nuevo; si sigue fallando, informe al administrador.';

interface CuerpoError {
  msg?: unknown;
  message?: unknown;
  errors?: Record<string, unknown>;
}

function motivoDeRespuesta(error: HttpErrorResponse, cuerpo: unknown): string | null {
  const datos = (cuerpo ?? null) as CuerpoError | null;
  if (typeof datos !== 'object' || datos === null) {
    return null;
  }
  if (esTexto(datos.msg)) {
    return datos.msg;
  }
  const validacion = motivosValidacion(datos.errors);
  if (validacion) {
    return validacion;
  }
  // En errores 5xx Laravel responde `message: "Server Error"` (en inglés y sin motivo).
  if (error.status < 500 && esTexto(datos.message)) {
    return datos.message;
  }
  return null;
}

/** Todos los mensajes de `errors` (sin repetir), en vez del «(and 1 more error)» de Laravel. */
function motivosValidacion(errores: Record<string, unknown> | undefined): string | null {
  if (!errores || typeof errores !== 'object') {
    return null;
  }
  const mensajes = Object.values(errores)
    .flatMap((lista) => (Array.isArray(lista) ? lista : [lista]))
    .filter(esTexto);
  return mensajes.length > 0 ? [...new Set(mensajes)].join(' ') : null;
}

function motivoPorEstado(status: number): string {
  switch (status) {
    case 401:
    case 419:
      return 'Su sesión venció. Vuelva a iniciar sesión e intente de nuevo.';
    case 403:
      return 'No tiene permiso para esta acción.';
    case 404:
      return 'No se encontró la información en el servidor. Recargue la página.';
    case 413:
      return 'El archivo es demasiado grande para el servidor. El tamaño máximo es 5 MB.';
    case 502:
    case 503:
    case 504:
      return 'El servidor no respondió a tiempo. Recargue la página y revise si la acción quedó hecha antes de repetirla.';
    default:
      return MENSAJE_REINTENTAR;
  }
}

function esTexto(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.trim() !== '';
}
