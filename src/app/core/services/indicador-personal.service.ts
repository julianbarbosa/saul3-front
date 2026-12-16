import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, forkJoin, map, Observable, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  IndicadorPersonalDashboardData,
  IngresoPorInspeccionItem,
  MovimientoPorEstadoItem,
  RespuestaIndicadorApi,
  RevisionesPersonalItem,
} from '../interfaces/indicador-personal.interface';

@Injectable({ providedIn: 'root' })
export class IndicadorPersonalService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.SAUL3_API_URL.replace(/\/$/, '');

  /**
   * Consulta los 3 indicadores personales del funcionario autenticado
   * en el rango de fechas [fechaInicial, fechaFinal] (formato YYYY-MM-DD).
   */
  consultarIndicadoresPersonales(
    fechaInicial: string,
    fechaFinal: string,
  ): Observable<IndicadorPersonalDashboardData> {
    const ini = encodeURIComponent(fechaInicial);
    const fin = encodeURIComponent(fechaFinal);

    const revisiones$ = this.http
      .get<RespuestaIndicadorApi<RevisionesPersonalItem | Record<string, Partial<RevisionesPersonalItem>>>>(
        `${this.base}/control-sanciones/indicadores/personal/cantidad-revisiones/${ini}/${fin}`,
      )
      .pipe(catchError(() => of({ success: false, msg: 'No fue posible consultar las revisiones personales.' } as RespuestaIndicadorApi<RevisionesPersonalItem>)));

    const porEstado$ = this.http
      .get<RespuestaIndicadorApi<MovimientoPorEstadoItem[]>>(
        `${this.base}/control-sanciones/indicadores/personal/cantidad-movimientos-por-estado/${ini}/${fin}`,
      )
      .pipe(catchError(() => of({ success: false, data: [] } as RespuestaIndicadorApi<MovimientoPorEstadoItem[]>)));

    const porInspeccion$ = this.http
      .get<RespuestaIndicadorApi<IngresoPorInspeccionItem[]>>(
        `${this.base}/control-sanciones/indicadores/personal/cantidad-ingresos-por-inspeccion/${ini}/${fin}`,
      )
      .pipe(catchError(() => of({ success: false, data: [] } as RespuestaIndicadorApi<IngresoPorInspeccionItem[]>)));

    return forkJoin({
      revisiones: revisiones$,
      porEstado: porEstado$,
      porInspeccion: porInspeccion$,
    }).pipe(
      map(({ revisiones, porEstado, porInspeccion }) => {
        const revNormalizada = this.normalizarRevisionPersonal(revisiones);
        const estadosNormalizados = (porEstado.success && Array.isArray(porEstado.data) ? porEstado.data : []).map(
          (item) => ({
            estado: String(item.estado ?? '').trim(),
            cantidad: this.aNumero(item.cantidad),
          }),
        );
        const inspeccionesNormalizadas = (
          porInspeccion.success && Array.isArray(porInspeccion.data) ? porInspeccion.data : []
        ).map((item) => ({
          inspeccion: String(item.inspeccion ?? 'Sin inspección').trim() || 'Sin inspección',
          cantidad: this.aNumero(item.cantidad),
        }));

        return {
          revisiones: revNormalizada,
          movimientosPorEstado: estadosNormalizados,
          ingresosPorInspeccion: inspeccionesNormalizadas,
          mensaje: !revisiones.success ? revisiones.msg : undefined,
        };
      }),
    );
  }

  /**
   * Soporta tanto el formato plano { colaborador, pendiente, ... }
   * como el formato legado de SAUL2 { [userId]: { colaborador, ... } } o arreglo de 1 elemento.
   */
  private normalizarRevisionPersonal(
    resp: RespuestaIndicadorApi<RevisionesPersonalItem | Record<string, Partial<RevisionesPersonalItem>>>,
  ): RevisionesPersonalItem | null {
    if (!resp.success || !resp.data) {
      return null;
    }

    let raw: Partial<RevisionesPersonalItem> | undefined;
    if (Array.isArray(resp.data)) {
      raw = resp.data[0];
    } else if ('colaborador' in resp.data || 'aprobada' in resp.data || 'pendiente' in resp.data) {
      raw = resp.data as Partial<RevisionesPersonalItem>;
    } else {
      const valores = Object.values(resp.data);
      raw = valores[0];
    }

    if (!raw) {
      return null;
    }

    return {
      colaborador: String(raw.colaborador ?? 'Mi actividad').trim(),
      pendiente: this.aNumero(raw.pendiente),
      aprobada: this.aNumero(raw.aprobada),
      rechazado: this.aNumero(raw.rechazado),
      cerrarporpago: this.aNumero(raw.cerrarporpago),
    };
  }

  private aNumero(valor: unknown): number {
    const num = Number(String(valor ?? '0').trim());
    return Number.isFinite(num) ? num : 0;
  }
}
