import { ActivatedRoute, Router } from '@angular/router';
import { BusquedaStateService } from '../services/busqueda-state.service';

const RUTA_PUBLICA = ['codigopolicia'] as const;

/**
 * true si el navegador está en /codigopolicia (con cualquier base-href, p. ej. /qa/codigopolicia).
 * En este contexto las peticiones a la API siempre son ciudadanas: reCAPTCHA sí, Bearer no,
 * aunque exista sesión de funcionario en las cookies.
 */
export function esContextoPublicoCodigoPolicia(): boolean {
  return location.pathname.split('/').includes(RUTA_PUBLICA[0]);
}

export interface RutasCodigoPoliciaCtx {
  route?: ActivatedRoute | null;
  busquedaState?: BusquedaStateService | null;
}

/** El módulo gestión-ciudadano opera exclusivamente en modo público (/codigopolicia). */
export function marcarAccesoPublicoCodigoPolicia(
  _router: Router,
  _route: ActivatedRoute,
  busquedaState: BusquedaStateService,
): void {
  busquedaState.accesoPublicoCodigoPolicia = esContextoPublicoCodigoPolicia();
}

/** El módulo gestión-ciudadano opera exclusivamente en modo público (/codigopolicia). */
export function esRutaPublicaCodigoPolicia(
  _router: Router,
  _route?: ActivatedRoute | null,
): boolean {
  return true;
}

/** Segmentos de navegación bajo la ruta pública /codigopolicia. */
export function rutasCodigoPolicia(
  _router: Router,
  sufijo?: string | string[],
  _ctx?: RutasCodigoPoliciaCtx | null,
): string[] {
  const parts = sufijo == null ? [] : Array.isArray(sufijo) ? sufijo : [sufijo];
  return parts.length ? [...RUTA_PUBLICA, ...parts] : [...RUTA_PUBLICA];
}
