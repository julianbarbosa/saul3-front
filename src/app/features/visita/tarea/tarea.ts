import { Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';

import { VisitaAccionRespuesta } from '../../../core/interfaces/visita.interface';
import { EstilosVisitaService } from '../../../core/services/estilos-visita.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { VisitaService } from '../../../core/services/visita.service';
import { Etiqueta } from '../../../shared/components/etiqueta/etiqueta';
import { PageHeader } from '../../../shared/components/header/header';
import {
  AccionTabla,
  AccionTablaEvento,
  ColumnaTabla,
  OpcionFiltro,
  OrdenTablaEvento,
  Table,
} from '../../../shared/components/table/table';
import { ID_VISITA_GESTION_SESION } from '../gestion/gestion';
import { ID_SOLICITUD_HISTORIAL_SESION } from '../historial/historial';
import {
  aFilaVista,
  claseFilaVisita,
  ORDEN_POR_DEFECTO,
  TAMANOS_PAGINA_VISITAS,
  opcionesEstados,
  opcionesVisitadores,
  TIPOS_SOLICITUD_PENDIENTES,
  UMBRALES_ALERTA_POR_DEFECTO,
  umbralesAlerta,
  urlRadicado,
  VisitaFilaVista,
} from '../utils/listado-visita.util';

/**
 * Permiso de SAUL de «Pasar a control posterior». Cambiar radicado y las anulaciones no van en la
 * bandeja: se hacen desde la gestión de la visita (recuadro «Acciones de la visita»).
 */
const PERMISO_PASAR_CONTROL_POSTERIOR = 'controlconstrucciones_pasarcontrolposterior';

/** En pendientes no se filtra por visitas ya emitidas. */
function opcionesEstadoSinEmitido(opciones: OpcionFiltro[]): OpcionFiltro[] {
  return opciones.filter((o) => {
    const valor = String(o.value).toLowerCase();
    return valor !== 'emitido' && o.label.toLowerCase() !== 'emitido';
  });
}

function puedeGestionarVisita(visita: VisitaFilaVista): boolean {
  return !!visita.ruta;
}

function puedePasarControlPosteriorVisita(visita: VisitaFilaVista, tienePermiso: boolean): boolean {
  const pendiente =
    visita.nombreEstado === 'Pendiente por visita' ||
    (visita.codigoEstado ?? '').toLowerCase() === 'pendientevisita';
  return (
    pendiente &&
    visita.nombreTipoSolicitud === 'Control Preventivo' &&
    tienePermiso
  );
}

/** Visitas Pendientes: Visitas que el usuario tiene por gestionar (SAUL: listarVisita). */
@Component({
  selector: 'app-tarea',
  imports: [Table, Etiqueta, PageHeader],
  templateUrl: './tarea.html',
  styleUrl: './tarea.css',
})
export class Tarea implements OnInit {
  private readonly visitaService = inject(VisitaService);
  private readonly router = inject(Router);
  /** Etiquetas de estado y botones de la guía (KIT UI SAUL3). */
  readonly estilos = inject(EstilosVisitaService);
  private readonly permisos = inject(PermisosService);
  readonly titulo = 'Visitas Pendientes';
  readonly filas = signal<VisitaFilaVista[]>([]);
  readonly total = signal(0);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly aviso = signal<{ tipo: 'success' | 'danger'; texto: string } | null>(null);
  private readonly procesando = signal(false);

  page = 1;
  pageSize = 10;
  orderBy: string = ORDEN_POR_DEFECTO.campo;
  orderDir: 'ASC' | 'DESC' = ORDEN_POR_DEFECTO.direccion;
  readonly tamanosPagina = TAMANOS_PAGINA_VISITAS;
  readonly claseFila = claseFilaVisita;
  /** Días de la leyenda de colores; los envía el backend junto con el listado. */
  readonly umbrales = signal(UMBRALES_ALERTA_POR_DEFECTO);
  private filtros: Record<string, string> = {};

  private readonly visitadores = signal<OpcionFiltro[]>([]);
  private readonly estados = signal<OpcionFiltro[]>([]);
  /**
   * Botones de la columna Acciones. «Ver historial» y «Observar visita» los ve quien entra al
   * listado; el resto solo si el permiso y el estado de la visita lo permiten.
   */
  readonly acciones: AccionTabla<VisitaFilaVista>[] = [
    {
      id: 'gestionar',
      icono: 'clipboard-check',
      etiqueta: 'Gestionar visita',
      visible: (fila) => puedeGestionarVisita(fila),
      deshabilitado: () => this.procesando(),
    },
    {
      id: 'historial',
      icono: 'clock-history',
      etiqueta: 'Ver historial',
      variante: 'primario',
      visible: (fila) => !!fila.idsolicitud,
      deshabilitado: () => this.procesando(),
    },
    {
      // SAUL: «Observar visita» (#!/visita/observar/{id}): la gestión en solo lectura.
      id: 'observar',
      icono: 'chat-left-text',
      etiqueta: 'Observar visita',
      variante: 'primario',
      visible: (fila) => !!fila.idvisita,
      deshabilitado: () => this.procesando(),
    },
    {
      id: 'control-posterior',
      icono: 'arrow-right-circle',
      etiqueta: 'Pasar a control posterior',
      visible: (fila) =>
        puedePasarControlPosteriorVisita(
          fila,
          this.permisos.tiene(PERMISO_PASAR_CONTROL_POSTERIOR),
        ),
      deshabilitado: () => this.procesando(),
    },
  ];

  private readonly celdaRadicado =
    viewChild<TemplateRef<{ $implicit: VisitaFilaVista }>>('celdaRadicado');
  private readonly celdaEstado =
    viewChild<TemplateRef<{ $implicit: VisitaFilaVista }>>('celdaEstado');

  /** Columnas de esta pantalla. Los filtros por columna solo van en campos que el backend sabe filtrar. */
  readonly columnas = computed<ColumnaTabla[]>(() => [
    { label: 'No Visita', campo: 'idvisita', sortable: true, tipoFiltro: 'numerico' },
    { label: 'Dirección', campo: 'direccion', sortable: true },
    { label: 'Radicado', campo: 'radicado', sortable: true, template: this.celdaRadicado() },
    {
      label: 'Tipo Solicitud',
      campo: 'nombreTipoSolicitud',
      sortable: true,
      tipoFiltro: 'seleccion',
      options: TIPOS_SOLICITUD_PENDIENTES,
    },
    {
      label: 'Estado',
      campo: 'nombreEstado',
      sortable: true,
      template: this.celdaEstado(),
      tipoFiltro: 'seleccion',
      options: opcionesEstadoSinEmitido(this.estados()),
    },
    {
      label: 'Visitador',
      campo: 'visitador',
      sortable: true,
      tipoFiltro: 'seleccion',
      options: this.visitadores(),
    },
    { label: 'Fecha Visita', campo: 'fechaVisitaTexto', activateFilter: false },
    // La fila trae «supervisor»; saul2 filtra y ordena por «revisor».
    { label: 'Revisor', campo: 'supervisor', campoConsulta: 'revisor', sortable: true },
    { label: 'Fecha Revisión', campo: 'fechaRevisionTexto', activateFilter: false },
  ]);

  ngOnInit(): void {
    this.cargar();
  }

  onFiltersChange(evento: {
    filter: Record<string, string>;
    page: number;
    pageSize: number;
  }): void {
    this.filtros = evento.filter;
    this.page = evento.page;
    this.pageSize = evento.pageSize;
    this.cargar();
  }

  onSortChange(orden: OrdenTablaEvento): void {
    this.orderBy = orden.campo;
    this.orderDir = orden.direccion;
    this.page = 1;
    this.cargar();
  }

  alAccionar(evento: AccionTablaEvento<VisitaFilaVista>): void {
    const fila = evento.fila;
    switch (evento.id) {
      case 'gestionar':
        this.gestionar(fila);
        break;
      case 'historial':
        this.verHistorial(fila);
        break;
      case 'observar':
        this.observar(fila);
        break;
      case 'control-posterior':
        if (
          confirm(
            '¿Está seguro que desea pasar esta visita a control posterior? ' +
              'Este cambio es irreversible y perderá toda la información de la visita de control preventivo.',
          )
        ) {
          this.ejecutar(
            this.visitaService.pasarControlPosterior(fila.idvisita),
            'La visita se cambió a control posterior.',
          );
        }
        break;
    }
  }

  private gestionar(fila: VisitaFilaVista): void {
    if (!fila.idvisita) {
      return;
    }
    sessionStorage.setItem(ID_VISITA_GESTION_SESION, String(fila.idvisita));
    void this.router.navigate(['/visita/gestionar'], { state: { idVisita: fila.idvisita } });
  }

  /** «Ver historial»: el id de la solicitud no va en la URL (como en la gestión). */
  private verHistorial(fila: VisitaFilaVista): void {
    if (!fila.idsolicitud) {
      return;
    }
    sessionStorage.setItem(ID_SOLICITUD_HISTORIAL_SESION, String(fila.idsolicitud));
    void this.router.navigate(['/visita/historial'], { state: { idSolicitud: fila.idsolicitud } });
  }

  /** «Observar visita»: la misma gestión, en solo lectura (`?accion=observar`). */
  private observar(fila: VisitaFilaVista): void {
    if (!fila.idvisita) {
      return;
    }
    sessionStorage.setItem(ID_VISITA_GESTION_SESION, String(fila.idvisita));
    void this.router.navigate(['/visita/gestionar'], {
      queryParams: { accion: 'observar' },
      state: { idVisita: fila.idvisita },
    });
  }

  private ejecutar(peticion: Observable<VisitaAccionRespuesta>, textoExito: string): void {
    this.procesando.set(true);
    this.aviso.set(null);
    peticion.subscribe({
      next: (r) => {
        this.procesando.set(false);
        if (r?.success) {
          this.aviso.set({ tipo: 'success', texto: r.message || r.msg || textoExito });
          this.cargar();
        } else {
          this.aviso.set({ tipo: 'danger', texto: r?.message || r?.msg || 'Error desconocido.' });
        }
      },
      error: (e: { error?: { msg?: string; message?: string } }) => {
        this.procesando.set(false);
        const texto = e?.error?.msg || e?.error?.message || 'Ocurrió un error. Intente nuevamente.';
        this.aviso.set({ tipo: 'danger', texto });
      },
    });
  }

  urlRadicado = urlRadicado;

  cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    this.visitaService
      .listarTareas({
        page: this.page,
        pageSize: this.pageSize,
        filtros: this.filtros,
        orderBy: this.orderBy,
        orderDir: this.orderDir,
      })
      .subscribe({
        next: (r) => {
          if (r?.success === false) {
            // saul2 responde 200 con { success: false, msg } cuando no reconoce al usuario.
            this.filas.set([]);
            this.total.set(0);
            this.error.set(r.msg || 'El servidor no devolvió visitas.');
            this.cargando.set(false);
            return;
          }
          this.filas.set((r?.data ?? []).map(aFilaVista));
          this.total.set(Number(r?.totalItems ?? 0));
          this.visitadores.set(opcionesVisitadores(r));
          this.estados.set(opcionesEstados(r));
          this.umbrales.set(umbralesAlerta(r));
          this.cargando.set(false);
        },
        error: () => {
          this.filas.set([]);
          this.total.set(0);
          this.error.set('No fue posible consultar las visitas. Intente nuevamente.');
          this.cargando.set(false);
        },
      });
  }
}
