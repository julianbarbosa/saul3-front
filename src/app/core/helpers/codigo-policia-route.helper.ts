import { ActivatedRoute, Router } from '@angular/router';
import { BusquedaStateService } from '../services/busqueda-state.service';

const RUTA_PUBLICA = ['codigopolicia'] as const;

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
  busquedaState.accesoPublicoCodigoPolicia = true;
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
