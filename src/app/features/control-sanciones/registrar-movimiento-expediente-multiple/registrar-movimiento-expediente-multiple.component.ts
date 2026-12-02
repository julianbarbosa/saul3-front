import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
  TemplateRef,
  viewChild,
  DestroyRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ControlSancionesExpedienteService } from '../../../core/services/control-sanciones-expediente.service';
import {
  ExpedienteListadoItem,
  InspeccionItem,
} from '../../../core/interfaces/control-sanciones-expediente.interface';
import { PermisosService } from '../../../core/services/permisos.service';
import { PageHeader } from '../../../shared/components/header/header';
import { ModalMensajeComponent } from '../../../shared/components/modal-mensaje/modal-mensaje';
import { ColumnaTabla, Table } from '../../../shared/components/table/table';
import { RegistrarMovimientoExpedienteComponent } from '../registrar-movimiento-expediente/registrar-movimiento-expediente.component';
import { esRespuestaExitosaSaul2, fechaDesdeLegacy } from '../utils/fecha-saul2.util';

const ESTADOS_EXPEDIENTE = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'aprobada', label: 'Aprobado' },
  { value: 'rechazado', label: 'Rechazado' },
  { value: 'enviadotesoreria', label: 'Enviado a tesorería' },
  { value: 'cerrarporpago', label: 'Cerrado por pago' },
  { value: 'devueltoportesoreria', label: 'Devuelto por tesorería' },
] as const;

const TAMANOS_PAGINA = [10, 20, 50];

export type ExpedienteFilaVista = ExpedienteListadoItem & {
  updatedAtTexto: string;
};

@Component({
  selector: 'app-registrar-movimiento-expediente-multiple',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PageHeader,
    ModalMensajeComponent,
    Table,
    RegistrarMovimientoExpedienteComponent,
  ],
  templateUrl: './registrar-movimiento-expediente-multiple.component.html',
  styleUrl: './registrar-movimiento-expediente-multiple.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrarMovimientoExpedienteMultipleComponent implements OnInit {
  readonly api = inject(ControlSancionesExpedienteService);
  private readonly destroyRef = inject(DestroyRef);
  readonly estados = ESTADOS_EXPEDIENTE;
  readonly permisos = inject(PermisosService);
  readonly tamanosPagina = TAMANOS_PAGINA;

  /** Estado del expediente elegido en las pestañas. */
  readonly estadoActivo = signal<string | undefined>(undefined);
  /** Inspección elegida en el filtro (solo para los estados que la requieren). */
  readonly inspeccionSeleccionada = signal<number | null>(null);
  private readonly todasLasFilas = signal<ExpedienteFilaVista[]>([]);
  readonly inspecciones = signal<InspeccionItem[]>([]);
  private readonly filtrosColumna = signal<Record<string, string>>({});
  readonly idsSeleccionadosKeys = signal<string[]>([]);
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly cargando = signal(false);
  readonly mensaje = signal('');
  readonly modalMensajeVisible = signal(false);
  readonly modalMensajeTexto = signal('');
  readonly modalMensajeVariante = signal<'info' | 'exito' | 'error'>('info');
  private modalTrasRegistroExitoso = false;
  readonly busquedaRealizada = signal(false);
  /** Expediente abierto en el modal de gestión (pendiente). */
  readonly comparendoModal = signal<string | null>(null);

  private readonly celdaAccion =
    viewChild<TemplateRef<{ $implicit: ExpedienteFilaVista }>>('celdaAccion');

  readonly columnas = computed<ColumnaTabla[]>(() => {
    const cols: ColumnaTabla[] = [
      { label: 'Comparendo', campo: 'formato', width: '28%' },
      { label: 'Nombre infractor', campo: 'nombre', width: '42%' },
      {
        label: 'Actualización',
        campo: 'updatedAtTexto',
        width: '30%',
        activateFilter: false,
      },
    ];
    if (this.estadoActivo() === 'pendiente') {
      cols[0] = { ...cols[0], width: '26%' };
      cols[1] = { ...cols[1], width: '40%' };
      cols[2] = { ...cols[2], width: '24%' };
      cols.push({
        label: 'Acción',
        campo: null,
        width: '10%',
        activateFilter: false,
        template: this.celdaAccion(),
      });
    }
    return cols;
  });

  readonly filasFiltradas = computed(() => {
    const filtros = this.filtrosColumna();
    const idFiltro = (filtros['id'] ?? '').trim();
    const formatoFiltro = (filtros['formato'] ?? '').trim();
    const nombreFiltro = (filtros['nombre'] ?? '').trim().toLowerCase();

    return this.todasLasFilas().filter((item) => {
      const idOk = !idFiltro || String(item.id).includes(idFiltro);
      const fmtOk = !formatoFiltro || (item.formato ?? '').includes(formatoFiltro);
      const nomOk = !nombreFiltro || (item.nombre ?? '').toLowerCase().includes(nombreFiltro);
      return idOk && fmtOk && nomOk;
    });
  });

  readonly total = computed(() => this.filasFiltradas().length);

  readonly filasPagina = computed(() => {
    const inicio = (this.page() - 1) * this.pageSize();
    return this.filasFiltradas().slice(inicio, inicio + this.pageSize());
  });

  readonly cantidadCheckeado = computed(() => this.idsSeleccionadosKeys().length);

  ngOnInit(): void {
    this.seleccionarEstado('pendiente');
    this.api
      .listarInspecciones()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((filas) => this.inspecciones.set(filas));
  }

  esPendiente(): boolean {
    return this.estadoActivo() === 'pendiente';
  }

  mostrarCheckboxes(): boolean {
    const estado = this.estadoActivo();
    return !!estado && estado !== 'pendiente';
  }

  requiereInspeccion(): boolean {
    return this.requiereInspeccionPara(this.estadoActivo() ?? '');
  }

  seleccionarEstado(estado: string): void {
    if (this.estadoActivo() === estado && this.busquedaRealizada()) {
      return;
    }
    if (!this.requiereInspeccionPara(estado)) {
      this.inspeccionSeleccionada.set(null);
    }
    this.estadoActivo.set(estado);
    this.todasLasFilas.set([]);
    this.idsSeleccionadosKeys.set([]);
    this.filtrosColumna.set({});
    this.page.set(1);
    this.busquedaRealizada.set(false);
    this.mensaje.set('');
    if (!this.requiereInspeccion()) {
      this.buscar();
    }
  }

  private requiereInspeccionPara(estado: string): boolean {
    return estado === 'rechazado' || estado === 'cerrarporpago' || estado === 'enviadotesoreria';
  }

  buscar(): void {
    const estado = this.estadoActivo();
    if (!estado) {
      return;
    }
    this.cargando.set(true);
    this.mensaje.set('');
    this.busquedaRealizada.set(false);
    this.idsSeleccionadosKeys.set([]);
    this.api
      .listarExpedientesPorEstado(estado, this.inspeccionSeleccionada() ?? '')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (filas) => {
          this.busquedaRealizada.set(true);
          this.page.set(1);
          this.todasLasFilas.set(
            filas.map((row) => ({
              ...row,
              isChecked: false,
              updatedAtTexto: this.fmt(row.updatedAt),
            })),
          );
          this.cargando.set(false);
        },
        error: () => {
          this.mensaje.set('Error al consultar expedientes.');
          this.cargando.set(false);
        },
      });
  }

  onPaginacion(evento: { filter: Record<string, string>; page: number; pageSize: number }): void {
    this.filtrosColumna.set(evento.filter ?? {});
    this.page.set(evento.page);
    this.pageSize.set(evento.pageSize);
  }

  onCambioPagina(pagina: number): void {
    this.page.set(pagina);
  }

  onCambioTamanoPagina(tamano: number): void {
    this.pageSize.set(tamano);
    this.page.set(1);
  }

  onSeleccionChange(ids: string[]): void {
    this.idsSeleccionadosKeys.set(ids);
  }

  idsSeleccionados(): number[] {
    return this.idsSeleccionadosKeys()
      .map((id) => Number(id))
      .filter((id) => !Number.isNaN(id));
  }

  registrarMovimiento(codigoEstado: string): void {
    const ids = this.idsSeleccionados();
    if (!ids.length) {
      this.mensaje.set('Seleccione al menos un expediente.');
      return;
    }
    this.mensaje.set('');
    this.cargando.set(true);
    this.api
      .registrarMovimientoMultiple({
        idComparendo: null,
        data: ids,
        comentario: '',
        estado: codigoEstado,
      })
      .subscribe({
        next: (r) => {
          this.cargando.set(false);
          const exito = esRespuestaExitosaSaul2(r);
          this.mostrarModalResultadoRegistro(
            r.msg ?? (exito ? 'Se registró el movimiento.' : 'No se pudo registrar el movimiento.'),
            exito,
          );
        },
        error: () => {
          this.cargando.set(false);
          this.mostrarModalResultadoRegistro('Error al registrar movimiento.', false);
        },
      });
  }

  mostrarModalResultadoRegistro(texto: string, exito: boolean): void {
    this.modalMensajeTexto.set(texto);
    this.modalMensajeVariante.set(exito ? 'exito' : 'error');
    this.modalTrasRegistroExitoso = exito;
    this.modalMensajeVisible.set(true);
  }

  cerrarModalMensajeRegistro(): void {
    this.modalMensajeVisible.set(false);
    if (this.modalTrasRegistroExitoso) {
      this.modalTrasRegistroExitoso = false;
      this.limpiar();
    }
  }

  limpiar(): void {
    this.todasLasFilas.set([]);
    this.inspeccionSeleccionada.set(null);
    this.estadoActivo.set(undefined);
    this.filtrosColumna.set({});
    this.idsSeleccionadosKeys.set([]);
    this.page.set(1);
    this.busquedaRealizada.set(false);
    this.mensaje.set('');
    this.comparendoModal.set(null);
  }

  fmt(val: unknown): string {
    const d = fechaDesdeLegacy(val as never);
    return d ? d.toLocaleString('es-CO') : '';
  }

  abrirModalGestion(fila: ExpedienteFilaVista): void {
    this.comparendoModal.set(fila.expediente?.trim() || fila.formato || null);
  }

  cerrarModalGestion(): void {
    this.comparendoModal.set(null);
  }

  onRegistroExitosoModal(): void {
    this.comparendoModal.set(null);
    if (this.estadoActivo()) {
      this.buscar();
    }
  }
}
