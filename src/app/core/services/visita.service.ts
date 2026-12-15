
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { HTTP_SKIP_LOADING } from '../interceptors/http-loading.interceptor';
import {
  AccionEstadoVisita,
  AdjuntoVisita,
  DatosFirmaVisita,
  EstadoFinalVisita,
  HistorialSolicitudVisitaRespuesta,
  VisitaCambioEstadoRespuesta,
  PersonaSaulRaw,
  VisitaAccionRespuesta,
  VisitaCampo,
  VisitaCategoria,
  VisitaDetalle,
  VisitaEncabezado,
  VisitaFormularioCategoriaRaw,
  VisitaListadoConsulta,
  VisitaDuplicada,
  VisitaListadoRespuesta,
  ReporteSolicitudesVisitaRespuesta,
} from '../interfaces/visita.interface';
import { EstilosVisitaService } from './estilos-visita.service';
import { serializarValorVisita } from './visita-limpia.service';

/**
 * El formulario de la visita guarda cada campo al salir de él (autoguardado).
 * Esas peticiones no muestran el overlay global de carga: el usuario sigue llenando
 * el formulario sin bloqueos. Los errores se siguen mostrando en el aviso de la pantalla.
 */
const SIN_OVERLAY = { [HTTP_SKIP_LOADING]: '1' } as const;
export interface VisitaGuardadoRespuesta {
  success: boolean;
  msg?: string;
  value?: string;
}

@Injectable({
  providedIn: 'root',
})
export class VisitaService {
  private readonly http = inject(HttpClient);
  /** Todas las llamadas de Visitas van a saul3 (Laravel). */
  private readonly baseUrl = environment.SAUL3_API_URL;

  constructor() {
    // Toda pantalla de Visitas usa este servicio: así la guía de estilos siempre queda aplicada.
    inject(EstilosVisitaService).iniciar();
  }

  obtenerFormulario(idVisita: number): Observable<VisitaFormularioCategoriaRaw[] | VisitaCategoria[]> {
    return this.http.get<VisitaFormularioCategoriaRaw[] | VisitaCategoria[]>(
      `${this.baseUrl}/visita/generar/${idVisita}`,
    );
  }

  /**
   * GET `/visita/{idVisita}`: detalle de la visita, la misma consulta que hace SAUL con `Visita.find`.
   * `baseUrl` no termina en "/", por eso la ruta empieza con "/visita".
   */
  findById(idVisita: string | number): Observable<VisitaDetalle> {
    return this.http.get<VisitaDetalle>(`${this.baseUrl}/visita/${idVisita}`);
  }

  urlDocumento(nombre: string): string | null {
    const archivo = nombre.trim();
    if (!archivo || archivo.includes('/') || archivo.includes('\\') || archivo.includes('..')) {
      return null;
    }
    return `${this.baseUrl}/visita/documento/${encodeURIComponent(archivo)}`;
  }

  /**
   * Descarga una imagen guardada como Blob (para editarla en el lienzo).
   * Va por HttpClient y no por `<img>`: así pasa por los interceptores y el lienzo no queda
   * bloqueado por CORS al exportar.
   */
  descargarDocumento(nombre: string): Observable<Blob> | null {
    const url = this.urlDocumento(nombre);
    // Sin overlay: el botón «Editar imagen» ya muestra «Cargando imagen…».
    return url ? this.http.get(url, { responseType: 'blob', headers: SIN_OVERLAY }) : null;
  }

  /** POST `/visita` de SAUL: un campo por petición, con su `codigo` y `tipoItem`. 1. */
  guardarCampo(
    idVisita: number,
    campo: VisitaCampo,
    valor: string | number | boolean | null = campo.valor,
  ): Observable<VisitaGuardadoRespuesta> {
    const body = new HttpParams()
      .set('idVisita', String(idVisita))
      .set('data[0][codigo]', campo.codigo)
      .set('data[0][tipoItem]', campo.tipo)
      .set('data[0][valor]', serializarValorVisita(valor));

    return this.http.post<VisitaGuardadoRespuesta>(`${this.baseUrl}/visita`, body.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...SIN_OVERLAY },
    });
  }

  /**
   * Mismo POST `/visita`, en multipart. La clave del archivo es `files[codigo][file]`,
   * que es la que SAUL guarda como imagen. No se fija Content-Type: el navegador pone el boundary.
   */
  guardarImagen(idVisita: number, campo: VisitaCampo, archivo: File): Observable<VisitaGuardadoRespuesta> {
    return this.http.post<VisitaGuardadoRespuesta>(
      `${this.baseUrl}/visita`,
      cuerpoImagenVisita(idVisita, campo, archivo),
      { headers: SIN_OVERLAY },
    );
  }

  /* ---------- Archivos adjuntos (saul: sección «Archivos Adjuntos») ---------- */

  /** GET `/visita/{idVisita}/adjuntos`. */
  listarAdjuntos(idVisita: number): Observable<AdjuntoVisita[]> {
    return this.http.get<AdjuntoVisita[]>(`${this.baseUrl}/visita/${idVisita}/adjuntos`, {
      headers: SIN_OVERLAY,
    });
  }

  /** Mismo POST `/visita` de las imágenes; el archivo viaja como `filesAdjuntos[0]` (igual que SAUL). */
  subirAdjunto(idVisita: number, archivo: File): Observable<VisitaGuardadoRespuesta> {
    const body = new FormData();
    body.append('idVisita', String(idVisita));
    body.append('filesAdjuntos[0]', archivo, archivo.name);
    return this.http.post<VisitaGuardadoRespuesta>(`${this.baseUrl}/visita`, body);
  }

  /** DELETE `/visita/{idVisita}/adjuntos/{idVisitaXDocumento}`. */
  /**
   * DELETE `/visita/{idVisita}/imagen/{codigo}`: «Eliminar imagen» de un campo del formulario.
   * saul3 valida permiso, estado de la visita y visitador asignado (mismas reglas de los botones).
   */
  eliminarImagen(idVisita: number, codigo: string): Observable<VisitaAccionRespuesta> {
    return this.http.delete<VisitaAccionRespuesta>(
      `${this.baseUrl}/visita/${idVisita}/imagen/${encodeURIComponent(codigo)}`,
    );
  }

  eliminarAdjunto(idVisita: number, idVisitaXDocumento: number): Observable<VisitaAccionRespuesta> {
    return this.http.delete<VisitaAccionRespuesta>(
      `${this.baseUrl}/visita/${idVisita}/adjuntos/${idVisitaXDocumento}`,
    );
  }

  /**
   * PUT `/visita/{idVisita}/respuesta-solicitante`: «Respuesta a solicitante».
   * Se guarda al salir del cuadro (autoguardado), por eso no muestra el overlay.
   */
  guardarRespuestaSolicitante(idVisita: number, respuesta: string): Observable<VisitaAccionRespuesta> {
    return this.http.put<VisitaAccionRespuesta>(
      `${this.baseUrl}/visita/${idVisita}/respuesta-solicitante`,
      { respuesta },
      { headers: SIN_OVERLAY },
    );
  }

  /**
   * GET `/visita/informe/{idVisita}`: PDF del formulario de la visita (plantilla Word en saul3).
   * Llega como Blob; si saul3 responde error, el cuerpo también es Blob con `{ success, msg }`.
   */
  generarInforme(idVisita: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/visita/informe/${idVisita}`, { responseType: 'blob' });
  }

  /* ---------- Listados (Control a Construcciones) ---------- */

  /** Visitas Pendientes: las que el usuario tiene por gestionar (SAUL: listarVisita). */
  listarPendientes(consulta: VisitaListadoConsulta): Observable<VisitaListadoRespuesta> {
    return this.listar(consulta, {});
  }

  /** Visitas Pendientes (GET /api/visita/tarea de saul3). */
  listarTareas(consulta: VisitaListadoConsulta): Observable<VisitaListadoRespuesta> {
    return this.listar(consulta, {});
  }

  /************************************************************************************** */
  /* ---------- Acciones sobre una visita ---------- */

  /**
   * Botones de estado de la gestión (Enviar a revisión, Pasar a firma, Devolver, Firmar).
   * `comentario` es el comentario interno: queda en el historial de la solicitud.
   * `firma` solo aplica a «firmar»: estado final y nueva visita (saul3 los valida).
   */
  cambiarEstado(
    idVisita: number,
    accion: AccionEstadoVisita,
    comentario: string,
    firma: DatosFirmaVisita | null = null,
  ): Observable<VisitaCambioEstadoRespuesta> {
    const cuerpo: {
      comentario: string;
      idEstadoFinal?: number;
      requiereNuevaVisita?: boolean;
      fechaNuevaVisita?: string;
    } = { comentario };
    if (accion === 'firmar' && firma !== null) {
      cuerpo.idEstadoFinal = firma.idEstadoFinal;
      cuerpo.requiereNuevaVisita = firma.fechaNuevaVisita !== null;
      if (firma.fechaNuevaVisita !== null) {
        cuerpo.fechaNuevaVisita = firma.fechaNuevaVisita;
      }
    }
    return this.http.post<VisitaCambioEstadoRespuesta>(
      `${this.baseUrl}/visita/${idVisita}/${accion}`,
      cuerpo,
    );
  }

  /** GET `/visita/estados-finales`: opciones de «Estado final de visita» (solo quien firma). */
  listarEstadosFinales(): Observable<EstadoFinalVisita[]> {
    return this.http
      .get<{ success: boolean; data: EstadoFinalVisita[] }>(`${this.baseUrl}/visita/estados-finales`)
      .pipe(map((respuesta) => respuesta.data ?? []));
  }

  /** PATCH `/visita/{idVisita}/radicado`: cambia el radicado de la solicitud de la visita. */
  cambiarRadicado(
    idVisita: number,
    radicado: string,
    motivo: string,
  ): Observable<VisitaAccionRespuesta> {
    return this.http.patch<VisitaAccionRespuesta>(`${this.baseUrl}/visita/${idVisita}/radicado`, {
      radicado,
      motivo,
    });
  }

  /** POST `/visita/{idVisita}/anular-asignacion`: queda pendiente por asignar y sin visitador. */
  anularAsignacion(idVisita: number, motivo: string): Observable<VisitaCambioEstadoRespuesta> {
    return this.http.post<VisitaCambioEstadoRespuesta>(
      `${this.baseUrl}/visita/${idVisita}/anular-asignacion`,
      { motivo },
    );
  }

  /** GET `/visita/solicitud/{idSolicitud}/historial`: solicitante, solicitud y sus movimientos. */
  consultarHistorialSolicitud(idSolicitud: number): Observable<HistorialSolicitudVisitaRespuesta> {
    return this.http.get<HistorialSolicitudVisitaRespuesta>(
      `${this.baseUrl}/visita/solicitud/${idSolicitud}/historial`,
    );
  }

  /** POST `/visita/{idVisita}/anular`: la visita queda anulada. */
  anularVisita(idVisita: number, motivo: string): Observable<VisitaCambioEstadoRespuesta> {
    return this.http.post<VisitaCambioEstadoRespuesta>(
      `${this.baseUrl}/visita/${idVisita}/anular`,
      { motivo },
    );
  }

  pasarControlPosterior(idVisita: number): Observable<VisitaAccionRespuesta> {
    return this.http.post<VisitaAccionRespuesta>(
      `${this.baseUrl}/visita/pasar-control-posterior/${idVisita}`,
      { confirmar: true },
    );
  }

  /**
   * POST `/visita/validar-direccion`: visitas en proceso con la misma dirección o el mismo NPN.
   * `idVisitaExcluir`: la visita que se está gestionando, para que no aparezca como duplicada.
   */
  buscarVisitasDuplicadas(
    direccion: string,
    npn: string | null,
    idVisitaExcluir: number | null,
  ): Observable<VisitaDuplicada[]> {
    return this.http
      .post<{ success: boolean; msg: string; data: VisitaDuplicada[] }>(
        `${this.baseUrl}/visita/validar-direccion`,
        { direccion, npn: npn || null, idVisitaExcluir },
      )
      .pipe(map((respuesta) => respuesta.data ?? []));
  }

  /**
   * GET `/visita/reporte-solicitudes`: solicitudes pendientes por asignar entre dos fechas (YYYY-MM-DD).
   * Ambas fechas son inclusivas; el backend valida el rango.
   */
  consultarReporteSolicitudes(
    fechaInicial: string,
    fechaFinal: string,
  ): Observable<ReporteSolicitudesVisitaRespuesta> {
    const params = new HttpParams().set('fechaInicial', fechaInicial).set('fechaFinal', fechaFinal);
    return this.http.get<ReporteSolicitudesVisitaRespuesta>(
      `${this.baseUrl}/visita/reporte-solicitudes`,
      { params },
    );
  }

  /**
   * GET del listado. saul3 espera cada parámetro como JSON `{"name","value"}`
   * (así los manda el $resource de AngularJS); la clave de la query no importa.
   * `fijos` son los filtros propios de cada pantalla y ganan sobre los de la tabla.
   * Usa `/visita/tarea` de saul3.
   */
  private listar(
    consulta: VisitaListadoConsulta,
    fijos: Record<string, string>,
    url = `${this.baseUrl}/visita/tarea`,
  ): Observable<VisitaListadoRespuesta> {
    const pares: [string, string | number][] = [
      ['currentPage', consulta.page],
      ['numPerPage', consulta.pageSize],
      ['orderBy', consulta.orderBy ?? 'idsolicitud'],
      ['orderDir', consulta.orderDir ?? 'ASC'],
    ];
    const filtros = { ...consulta.filtros, ...fijos };
    for (const [name, value] of Object.entries(filtros)) {
      if (String(value).trim() !== '') {
        pares.push([name, value]);
      }
    }

    let params = new HttpParams();
    pares.forEach(([name, value], i) => {
      params = params.set(String(i), JSON.stringify({ name, value }));
    });

    return this.http.get<VisitaListadoRespuesta>(url, { params });
  }
}

/** Pasa la entidad Visita de SAUL a los textos del encabezado. Lo que no viene queda vacío o null. */
export function aEncabezadoVisita(visita: VisitaDetalle): VisitaEncabezado {
  return {
    consecutivo: visita.idVisita,
    estado: textoOVacio(visita.estado?.nombre),
    visitador: nombrePersona(visita.visitador),
    revisor: nombrePersona(visita.supervisor),
    tipoVisita: textoOVacio(visita.tipoVisita?.descripcion),
    radicadoSolicitud: textoONull(visita.solicitud?.radicado),
    radicadoRespuesta: textoONull(visita.solicitud?.radicadohijo),
    radicadoInspeccion: textoONull(visita.radicadoInspeccion),
  };
}

function nombrePersona(persona: PersonaSaulRaw | null | undefined): string {
  return [persona?.firstName, persona?.lastName]
    .map((parte) => textoOVacio(parte))
    .filter((parte) => parte.length > 0)
    .join(' ');
}

/**
 * Acepta cualquier valor: SAUL a veces manda números u otros tipos donde se espera texto,
 * y `.trim()` sobre un número rompería el encabezado de esa visita.
 */
function textoOVacio(texto: unknown): string {
  if (texto === null || texto === undefined || typeof texto === 'object') {
    return '';
  }
  return String(texto).trim();
}

function textoONull(texto: unknown): string | null {
  return textoOVacio(texto) || null;
}

/** Multipart de SAUL: el archivo viaja como `files[codigo][file]`, no como texto. */
export function cuerpoImagenVisita(idVisita: number, campo: VisitaCampo, archivo: File): FormData {
  const body = new FormData();
  body.append('idVisita', String(idVisita));
  body.append('data[0][codigo]', campo.codigo);
  body.append('data[0][tipoItem]', campo.tipo);
  body.append('data[0][valor]', serializarValorVisita(campo.valor));
  body.append(`files[${campo.codigo}][file]`, archivo, archivo.name);
  return body;
}
