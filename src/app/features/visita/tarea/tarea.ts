import { Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { Router } from '@angular/router';

import { EstilosVisitaService } from '../../../core/services/estilos-visita.service';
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
  readonly titulo = 'Visitas Pendientes';
  readonly filas = signal<VisitaFilaVista[]>([]);
  readonly total = signal(0);
  readonly cargando = signal(false);
  readonly error = signal('');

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
   * Botones de la columna Acciones. «Pasar a control posterior», cambiar radicado y las anulaciones
   * no van aquí: se hacen dentro de la visita, en el recuadro «Acciones de la visita».
   */
  readonly acciones: AccionTabla<VisitaFilaVista>[] = [
    {
      id: 'gestionar',
      icono: 'clipboard-check',
      etiqueta: 'Gestionar visita',
      visible: (fila) => puedeGestionarVisita(fila),
    },
    {
      id: 'historial',
      icono: 'clock-history',
      etiqueta: 'Ver historial',
      variante: 'primario',
      visible: (fila) => !!fila.idsolicitud,
    },
    {
      // SAUL: «Observar visita» (#!/visita/observar/{id}): la gestión en solo lectura.
      id: 'observar',
      icono: 'chat-left-text',
      etiqueta: 'Observar visita',
      variante: 'primario',
      visible: (fila) => !!fila.idvisita,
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
