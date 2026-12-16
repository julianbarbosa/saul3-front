import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ExpedientesElectronicosGeneradosRespuesta } from '../interfaces/expediente-comparendo.interface';

@Injectable({ providedIn: 'root' })
export class ExpedienteComparendoService {
  private readonly http = inject(HttpClient);

  /**
   * GET `/comparendoexpediente/reporte/expedientes-electronicos-generados`
   * Fechas en YYYY-MM-DD; paginación server-side.
   */
  consultarExpedientesGenerados(
    fechaInicial: string,
    fechaFinal: string,
    page = 1,
    perPage = 50,
    estadoCodigo?: string | null,
  ): Observable<ExpedientesElectronicosGeneradosRespuesta> {
    let params = new HttpParams()
      .set('fechaInicial', fechaInicial)
      .set('fechaFinal', fechaFinal)
      .set('page', String(page))
      .set('perPage', String(perPage));

    if (estadoCodigo) {
      params = params.set('estadoCodigo', estadoCodigo);
    }

    return this.http.get<ExpedientesElectronicosGeneradosRespuesta>(
      `${environment.SAUL3_API_URL}/comparendoexpediente/reporte/expedientes-electronicos-generados`,
      { params },
    );
  }

  /**
   * GET `/comparendoexpediente/reporte/expedientes-electronicos-generados/excel`
   * Mismos filtros que la consulta; descarga XLSX con todos los registros (hasta límite del servidor).
   */
  descargarExcelExpedientesGenerados(
    fechaInicial: string,
    fechaFinal: string,
    estadoCodigo?: string | null,
  ): Observable<Blob> {
    let params = new HttpParams()
      .set('fechaInicial', fechaInicial)
      .set('fechaFinal', fechaFinal);

    if (estadoCodigo) {
      params = params.set('estadoCodigo', estadoCodigo);
    }

    return this.http.get(
      `${environment.SAUL3_API_URL}/comparendoexpediente/reporte/expedientes-electronicos-generados/excel`,
      { params, responseType: 'blob' },
    );
  }
}