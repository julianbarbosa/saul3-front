import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, forkJoin, map, Observable, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  IngresoPorInspeccionItem,
  MovimientoPorEstadoItem,
  RespuestaIndicadorApi,
  RevisionesPersonalItem,
} from '../interfaces/indicador-personal.interface';

export interface IndicadorGrupoDashboardData {
  revisionesPorFuncionario: RevisionesPersonalItem[];
  movimientosPorEstado: MovimientoPorEstadoItem[];
  ingresosPorInspeccion: IngresoPorInspeccionItem[];
  mensaje?: string;
}

@Injectable({ providedIn: 'root' })
export class IndicadorGrupoService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.SAUL3_API_URL.replace(/\/$/, '');

  consultarIndicadoresGrupo(
    fechaInicial: string,
    fechaFinal: string,
  ): Observable<IndicadorGrupoDashboardData> {
    const ini = encodeURIComponent(fechaInicial);
    const fin = encodeURIComponent(fechaFinal);

    const revisiones$ = this.http
      .get<RespuestaIndicadorApi<RevisionesPersonalItem[]>>(
        `${this.base}/control-sanciones/indicadores/grupo/cantidad-revisiones/${ini}/${fin}`,
      )
      .pipe(
        catchError(() =>
          of({
            success: false,
            msg: 'No fue posible consultar las revisiones por funcionario.',
          } as RespuestaIndicadorApi<RevisionesPersonalItem[]>),
        ),
      );

    const porEstado$ = this.http
      .get<RespuestaIndicadorApi<MovimientoPorEstadoItem[]>>(
        `${this.base}/control-sanciones/indicadores/grupo/cantidad-movimientos-por-estado/${ini}/${fin}`,
      )
      .pipe(catchError(() => of({ success: false, data: [] } as RespuestaIndicadorApi<MovimientoPorEstadoItem[]>)));

    const porInspeccion$ = this.http
      .get<RespuestaIndicadorApi<IngresoPorInspeccionItem[]>>(
        `${this.base}/control-sanciones/indicadores/grupo/cantidad-ingresos-por-inspeccion/${ini}/${fin}`,
      )
      .pipe(catchError(() => of({ success: false, data: [] } as RespuestaIndicadorApi<IngresoPorInspeccionItem[]>)));

    return forkJoin({
      revisiones: revisiones$,
      porEstado: porEstado$,
      porInspeccion: porInspeccion$,
    }).pipe(
      map(({ revisiones, porEstado, porInspeccion }) => {
        const listaRevisiones =
          revisiones.success && Array.isArray(revisiones.data)
            ? revisiones.data.map((item) => this.normalizarFilaFuncionario(item))
            : [];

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
          revisionesPorFuncionario: listaRevisiones,
          movimientosPorEstado: estadosNormalizados,
          ingresosPorInspeccion: inspeccionesNormalizadas,
          mensaje: !revisiones.success ? revisiones.msg : undefined,
        };
      }),
    );
  }

  private normalizarFilaFuncionario(raw: Partial<RevisionesPersonalItem>): RevisionesPersonalItem {
    return {
      colaborador: String(raw.colaborador ?? '').trim() || '—',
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