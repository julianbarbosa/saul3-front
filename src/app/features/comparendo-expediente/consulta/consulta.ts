import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';

import { ExpedientesElectronicosGeneradosRespuesta } from '../../../core/interfaces/expediente-comparendo.interface';
import { BusquedaStateService } from '../../../core/services/busqueda-state.service';
import { ExpedienteComparendoService } from '../../../core/services/expediente-comparendo.service';
import { DetalleComparendoComponent } from '../../comparendo/gestion-ciudadano/detalle-comparendo/detalle-comparendo.component';
import { Alerta, AlertaTipo } from '../../../shared/components/alerta/alerta';
import { Button } from '../../../shared/components/button/button';
import { Calendario } from '../../../shared/components/calendario/calendario';
import { PageHeader } from '../../../shared/components/header/header';
import { Select } from '../../../shared/components/select/select';
import {
  AccionTabla,
  AccionTablaEvento,
  Table,
} from '../../../shared/components/table/table';
import { calendarioAIso } from '../../../shared/utils/fecha-calendario';
import {
  COLUMNAS_REPORTE_EE_GENERADOS,
  comparendoIdDeFila,
  enriquecerFilasReporteEe,
} from './columnas-reporte-ee';
import { OPCIONES_ESTADO_CONSULTA_EE } from './estados-consulta-ee';

interface MensajeConsulta {
  tipo: AlertaTipo;
  texto: string;
}

const TAMANOS_PAGINA = [25, 50, 100];

function primerDiaDelMes(): string {
  const hoy = new Date();
  const d = String(hoy.getDate()).padStart(2, '0');
  const m = String(hoy.getMonth() + 1).padStart(2, '0');
  return `01/${m}/${hoy.getFullYear()}`;
}

function hoyCalendario(): string {
  const hoy = new Date();
  const d = String(hoy.getDate()).padStart(2, '0');
  const m = String(hoy.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${hoy.getFullYear()}`;
}

@Component({
  selector: 'app-consulta',
  imports: [PageHeader, Calendario, Select, Button, Alerta, Table, DetalleComparendoComponent],
  templateUrl: './consulta.html',
  styleUrl: './consulta.css',
})
export class Consulta {
  private readonly expedienteService = inject(ExpedienteComparendoService);
  private readonly busquedaState = inject(BusquedaStateService);

  readonly titulo = 'Expedientes electrónicos';
  readonly descripcion =
    'Consulte los expedientes electrónicos generados en su inspección por rango de fecha de generación.';

  readonly columnas = COLUMNAS_REPORTE_EE_GENERADOS;
  readonly accionesTabla: AccionTabla<Record<string, unknown>>[] = [
    {
      id: 'ver-detalle-comparendo',
      icono: 'eye',
      etiqueta: 'Ver detalle de comparendo',
      variante: 'primario',
      visible: (fila) => comparendoIdDeFila(fila) != null,
    },
  ];
  readonly mostrarModalDetalle = signal(false);
  readonly tamanosPagina = TAMANOS_PAGINA;
  readonly opcionesEstado = OPCIONES_ESTADO_CONSULTA_EE;

  readonly fechaInicialTexto = signal(primerDiaDelMes());
  readonly fechaFinalTexto = signal(hoyCalendario());
  readonly estadoCodigo = signal('');
  readonly validarCampos = signal(false);
  readonly cargando = signal(false);
  readonly descargandoExcel = signal(false);
  readonly consultado = signal(false);

  readonly filas = signal<Record<string, unknown>[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = signal(50);
  readonly mensaje = signal<MensajeConsulta | null>(null);

  readonly fechaInicialIso = computed(() => calendarioAIso(this.fechaInicialTexto()) ?? '');
  readonly fechaFinalIso = computed(() => calendarioAIso(this.fechaFinalTexto()) ?? '');

  readonly rangoInvalido = computed(() => {
    const ini = this.fechaInicialIso();
    const fin = this.fechaFinalIso();
    return Boolean(ini && fin && ini > fin);
  });

  readonly filtrosDeshabilitados = computed(() => this.cargando() || this.descargandoExcel());

  readonly fechaFinalInvalida = computed(() => this.validarCampos() && this.rangoInvalido());

  readonly mensajeErrorFechaFinal = computed(() =>
    this.rangoInvalido()
      ? 'La fecha inicial no puede ser posterior a la fecha final.'
      : 'Debe ingresar la fecha final.',
  );

  readonly puedeBuscar = computed(
    () =>
      Boolean(
        this.fechaInicialIso() &&
          this.fechaFinalIso() &&
          !this.rangoInvalido() &&
          !this.cargando() &&
          !this.descargandoExcel(),
      ),
  );

  readonly puedeGenerarExcel = computed(
    () =>
      Boolean(
        this.fechaInicialIso() &&
          this.fechaFinalIso() &&
          !this.rangoInvalido() &&
          !this.cargando() &&
          !this.descargandoExcel(),
      ),
  );

  readonly hayResultados = computed(() => this.consultado() && this.total() > 0);

  readonly etiquetaBuscar = computed(() => (this.cargando() ? 'Buscando…' : 'Buscar'));
  readonly etiquetaGenerarExcel = computed(() =>
    this.descargandoExcel() ? 'Generando…' : 'Generar Excel',
  );

  actualizarFechaInicial(texto: string): void {
    this.fechaInicialTexto.set(texto);
  }

  actualizarFechaFinal(texto: string): void {
    this.fechaFinalTexto.set(texto);
  }

  actualizarEstado(codigo: string): void {
    this.estadoCodigo.set(codigo);
  }

  generarExcel(): void {
    if (this.descargandoExcel()) {
      return;
    }

    this.validarCampos.set(true);
    this.mensaje.set(null);

    if (!this.puedeGenerarExcel()) {
      this.mensaje.set({
        tipo: 'error',
        texto: this.rangoInvalido()
          ? 'La fecha inicial no puede ser posterior a la fecha final.'
          : 'Debe ingresar la fecha inicial y la fecha final.',
      });
      return;
    }

    const fechaInicial = this.fechaInicialIso();
    const fechaFinal = this.fechaFinalIso();

    this.descargandoExcel.set(true);
    this.expedienteService
      .descargarExcelExpedientesGenerados(
        fechaInicial,
        fechaFinal,
        this.estadoCodigo() || null,
      )
      .pipe(finalize(() => this.descargandoExcel.set(false)))
      .subscribe({
        next: (blob) => this.guardarArchivoExcel(blob, fechaInicial, fechaFinal),
        error: (error: HttpErrorResponse) => void this.procesarErrorDescargaExcel(error),
      });
  }

  private guardarArchivoExcel(blob: Blob, fechaInicial: string, fechaFinal: string): void {
    if (blob.type.includes('json')) {
      void blob.text().then((texto) => {
        try {
          const json = JSON.parse(texto) as { msg?: string };
          this.mensaje.set({
            tipo: 'error',
            texto: json.msg || 'No fue posible generar el archivo Excel.',
          });
        } catch {
          this.mensaje.set({
            tipo: 'error',
            texto: 'No fue posible generar el archivo Excel.',
          });
        }
      });
      return;
    }

    const nombre = `expedientes_electronicos_${fechaInicial}_${fechaFinal}.xlsx`;
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    URL.revokeObjectURL(url);
    this.mensaje.set({
      tipo: 'exito',
      texto: 'Archivo Excel generado correctamente.',
    });
  }

  private async procesarErrorDescargaExcel(error: HttpErrorResponse): Promise<void> {
    const texto = await this.mensajeDeErrorDescarga(error);
    this.mensaje.set({ tipo: 'error', texto });
  }

  private async mensajeDeErrorDescarga(error: HttpErrorResponse): Promise<string> {
    if (error.error instanceof Blob) {
      try {
        const cuerpo = await error.error.text();
        const json = JSON.parse(cuerpo) as {
          message?: string;
          msg?: string;
          errors?: Record<string, string[]>;
        };
        if (error.status === 422 && json.errors) {
          const primero = Object.values(json.errors).flat()[0];
          if (primero) {
            return primero;
          }
        }
        if (json.message) {
          return json.message;
        }
        if (json.msg) {
          return json.msg;
        }
      } catch {
        /* respuesta no JSON */
      }
    }
    return this.mensajeDeError(error);
  }

  buscar(reiniciarPagina = true): void {
    if (this.cargando()) {
      return;
    }
    this.validarCampos.set(true);
    this.mensaje.set(null);

    if (!this.puedeBuscar()) {
      this.mensaje.set({
        tipo: 'error',
        texto: this.rangoInvalido()
          ? 'La fecha inicial no puede ser posterior a la fecha final.'
          : 'Debe ingresar la fecha inicial y la fecha final.',
      });
      return;
    }

    if (reiniciarPagina) {
      this.page.set(1);
    }

    this.cargando.set(true);
    this.expedienteService
      .consultarExpedientesGenerados(
        this.fechaInicialIso(),
        this.fechaFinalIso(),
        this.page(),
        this.pageSize(),
        this.estadoCodigo() || null,
      )
      .pipe(finalize(() => this.cargando.set(false)))
      .subscribe({
        next: (respuesta) => this.procesarRespuesta(respuesta),
        error: (error: HttpErrorResponse) =>
          this.mensaje.set({ tipo: 'error', texto: this.mensajeDeError(error) }),
      });
  }

  alCambiarPagina(nuevaPagina: number): void {
    this.page.set(nuevaPagina);
    this.buscar(false);
  }

  alCambiarTamanoPagina(tamano: number): void {
    this.pageSize.set(tamano);
    this.buscar(true);
  }

  alAccionarTabla(evento: AccionTablaEvento<Record<string, unknown>>): void {
    if (evento.id === 'ver-detalle-comparendo') {
      this.abrirModalDetalleComparendo(evento.fila);
    }
  }

  abrirModalDetalleComparendo(fila: Record<string, unknown>): void {
    const comparendoId = comparendoIdDeFila(fila);
    if (comparendoId == null) {
      this.mensaje.set({
        tipo: 'error',
        texto: 'No se encontró el identificador del comparendo para este registro.',
      });
      return;
    }

    const identificacion = String(fila['identificacion'] ?? '').trim();
    this.busquedaState.comparendoId = comparendoId;
    this.busquedaState.identificacion = identificacion !== '' ? identificacion : null;
    this.busquedaState.expediente =
      fila['expediente'] != null ? String(fila['expediente']) : null;
    this.mostrarModalDetalle.set(true);
  }

  cerrarModalDetalleComparendo(): void {
    this.mostrarModalDetalle.set(false);
    this.busquedaState.comparendoId = null;
  }

  private procesarRespuesta(respuesta: ExpedientesElectronicosGeneradosRespuesta): void {
    this.consultado.set(true);

    if (!respuesta?.success) {
      this.filas.set([]);
      this.total.set(0);
      this.mensaje.set({
        tipo: 'error',
        texto: respuesta?.msg || 'No fue posible generar el reporte. Intente nuevamente.',
      });
      return;
    }

    const data = respuesta.data;
    const registros = data?.registros ?? [];
    const total = data?.total ?? 0;

    this.filas.set(enriquecerFilasReporteEe(registros as Record<string, unknown>[]));
    this.total.set(total);

    if (data?.page) {
      this.page.set(data.page);
    }
    if (data?.perPage) {
      this.pageSize.set(data.perPage);
    }

    if (total === 0) {
      this.mensaje.set({
        tipo: 'info',
        texto: 'No se encontraron expedientes electrónicos en el rango indicado.',
      });
      return;
    }

    this.mensaje.set({
      tipo: 'exito',
      texto: respuesta.msg || `Se encontraron ${total} expedientes electrónicos.`,
    });
  }

  private mensajeDeError(error: HttpErrorResponse): string {
    if (error.status === 422) {
      const errores = error.error?.errors as Record<string, string[]> | undefined;
      const primero = errores ? Object.values(errores).flat()[0] : null;
      return primero || error.error?.message || 'Las fechas no son válidas.';
    }
    if (error.status === 401) {
      return 'Su sesión terminó. Ingrese nuevamente.';
    }
    if (error.status === 403) {
      return 'No tiene permiso para consultar este reporte.';
    }
    if (error.status === 0) {
      return 'No fue posible conectar con el servidor. Verifique su conexión e intente nuevamente.';
    }
    return error.error?.msg || 'No fue posible generar el reporte. Intente nuevamente.';
  }
}