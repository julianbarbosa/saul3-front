import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ObjecionBandeja {
  id: number;
  idcomparendo: number;
  numero_radicado_orfeo?: string | null;
  fechaobjecion: string;
  idestado: number | null;
  fecha_inicio_gestion: string | null;
  fecha_cierre_gestion: string | null;
  estado_codigo: string;
  estado_nombre: string;
  estado_tipo: string | null;
  numeroformato: string;
  expediente: string;
  fechacomparendo: string;
  identificacioninfractor: string;
  nombreinfractor: string;
  apellidoinfractor: string;
  idinspeccion: number;
}

export interface BandejaObjecionesRespuesta {
  success: boolean;
  data: ObjecionBandeja[];
  totalItems: number;
  currentPage: number;
  numPerPage: number;
  totalPages: number;
}

export interface ObjecionDetalleEstado {
  nombre: string;
  descripcion: string | null;
  codigo: string;
  tipo: string | null;
}

export interface ObjecionDetalleComparendo {
  expediente: string | null;
  fechacomparendo: string | null;
  identificacioninfractor: string | null;
  nombreinfractor: string | null;
  apellidoinfractor: string | null;
  direccion: string | null;
  inspeccion: string | null;
  barrio: string | null;
  hechos: string | null;
  descargos: string | null;
  estado: ObjecionDetalleEstado | null;
}

export interface ObjecionHistorialEstado {
  created_at: string;
  observacion: string | null;
  estado_anterior: ObjecionDetalleEstado | null;
  estado_nuevo: ObjecionDetalleEstado | null;
  usuario: { first_name: string; last_name: string } | null;
}

export interface ObjecionDetalle {
  fechaobjecion: string;
  idcomparendo: number;
  numero_radicado_orfeo?: string | null;
  idestado: number | null;
  imponermedida: boolean | string | number | null;
  argumentos: string | null;
  telefono: string | null;
  email: string | null;
  direccionnotifica: string | null;
  conciliacion: string | null;
  recursoapelacion: string | null;
  decision: string | null;
  fecha_inicio_gestion: string | null;
  fecha_cierre_gestion: string | null;
  comparendo: ObjecionDetalleComparendo;
  estado: ObjecionDetalleEstado | null;
  archivos: unknown[];
  historial_estados: ObjecionHistorialEstado[];
}

export interface ObjecionDetalleRespuesta {
  success: boolean;
  data: ObjecionDetalle;
}

export interface IniciarGestionDatos {
  idObjecion: number;
  estado: string;
  estado_nombre: string;
  fecha_inicio_gestion: string;
}

export interface IniciarGestionRespuesta {
  success: boolean;
  msg: string;
  data: IniciarGestionDatos;
}

export interface RegistrarAnalisisRespuesta {
  success: boolean;
  msg?: string;
}

export interface RegistrarDecisionPayload {
  decision: string;
  imponermedida: number;
  conciliacion: string | null;
  recursoapelacion: string | null;
}

export interface RegistrarDecisionDatos {
  id: number;
  idestado: number;
  estado: string;
  decision: string;
}

export interface RegistrarDecisionRespuesta {
  success: boolean;
  msg?: string;
  data: RegistrarDecisionDatos;
}

export interface CerrarGestionDatos {
  id: number;
  idestado: number;
  estado: string;
  fecha_cierre_gestion: string;
}

export interface CerrarGestionRespuesta {
  success: boolean;
  msg?: string;
  data: CerrarGestionDatos;
}

export interface BandejaObjecionesConsulta {
  currentPage: number;
  numPerPage: number;
}

@Injectable({ providedIn: 'root' })
export class BandejaObjecionesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.SAUL3_API_URL.replace(/\/$/, '');

  listar(consulta: BandejaObjecionesConsulta): Observable<BandejaObjecionesRespuesta> {
    const params = new HttpParams()
      .set('currentPage', consulta.currentPage)
      .set('numPerPage', consulta.numPerPage);

    return this.http.get<BandejaObjecionesRespuesta>(`${this.baseUrl}/objeciones/gestion/bandeja`, {
      params,
    });
  }

  obtenerDetalle(id: number): Observable<ObjecionDetalleRespuesta> {
    return this.http.get<ObjecionDetalleRespuesta>(
      `${this.baseUrl}/objeciones/gestion/${encodeURIComponent(String(id))}`,
    );
  }

  iniciarGestion(id: number): Observable<IniciarGestionRespuesta> {
    return this.http.post<IniciarGestionRespuesta>(
      `${this.baseUrl}/objeciones/gestion/${encodeURIComponent(String(id))}/iniciar-gestion`,
      {},
    );
  }

  registrarAnalisis(id: number, analisis: string): Observable<RegistrarAnalisisRespuesta> {
    return this.http.post<RegistrarAnalisisRespuesta>(
      `${this.baseUrl}/objeciones/gestion/${encodeURIComponent(String(id))}/registrar-analisis`,
      { analisis },
    );
  }

  registrarDecision(
    id: number,
    payload: RegistrarDecisionPayload,
  ): Observable<RegistrarDecisionRespuesta> {
    return this.http.post<RegistrarDecisionRespuesta>(
      `${this.baseUrl}/objeciones/gestion/${encodeURIComponent(String(id))}/registrar-decision`,
      payload,
    );
  }

  cerrarGestion(id: number, observacion: string): Observable<CerrarGestionRespuesta> {
    return this.http.post<CerrarGestionRespuesta>(
      `${this.baseUrl}/objeciones/gestion/${encodeURIComponent(String(id))}/cerrar`,
      { observacion },
    );
  }
}
