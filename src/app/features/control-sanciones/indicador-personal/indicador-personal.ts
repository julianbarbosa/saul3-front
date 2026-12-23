import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import type { EChartsCoreOption } from 'echarts/core';
import { NgxEchartsDirective } from 'ngx-echarts';
import {
  IngresoPorInspeccionItem,
  MovimientoPorEstadoItem,
  RevisionesPersonalItem,
} from '../../../core/interfaces/indicador-personal.interface';
import { IndicadorPersonalService } from '../../../core/services/indicador-personal.service';
import { Button } from '../../../shared/components/button/button';
import { Calendario } from '../../../shared/components/calendario/calendario';
import { Etiqueta } from '../../../shared/components/etiqueta/etiqueta';
import { PageHeader } from '../../../shared/components/header/header';
import { ColumnaTabla, Table } from '../../../shared/components/table/table';

@Component({
  selector: 'app-indicador-personal',
  imports: [CommonModule, NgxEchartsDirective, PageHeader, Calendario, Button, Etiqueta, Table],
  templateUrl: './indicador-personal.html',
  styleUrl: './indicador-personal.css',
})
export class IndicadorPersonal {
  private readonly indicadorService = inject(IndicadorPersonalService);

  /** Fechas en formato dd/mm/aaaa (formato por defecto de app-calendario). */
  readonly fechaInicial = signal<string>(this.obtenerPrimerDiaDelMes());
  readonly fechaFinal = signal<string>(this.obtenerHoy());

  readonly validarCampos = signal<boolean>(false);
  readonly cargando = signal<boolean>(false);
  readonly consultado = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  readonly revisiones = signal<RevisionesPersonalItem | null>(null);
  readonly movimientosPorEstado = signal<MovimientoPorEstadoItem[]>([]);
  readonly ingresosPorInspeccion = signal<IngresoPorInspeccionItem[]>([]);

  readonly columnasPorEstado: ColumnaTabla[] = [
    { label: 'Estado', campo: 'estado' },
    { label: 'Cantidad', campo: 'cantidad', className: 'text-center' },
  ];

  readonly columnasPorInspeccion: ColumnaTabla[] = [
    { label: 'Inspección', campo: 'inspeccion', format: 'capitalize' },
    { label: 'Cantidad', campo: 'cantidad', className: 'text-center' },
  ];

  readonly fechaInicialIso = computed(() => this.aIso(this.fechaInicial()));
  readonly fechaFinalIso = computed(() => this.aIso(this.fechaFinal()));

  readonly rangoInvalido = computed(() => {
    const ini = this.fechaInicialIso();
    const fin = this.fechaFinalIso();
    return Boolean(ini && fin && ini > fin);
  });

  readonly puedeConsultar = computed(() => {
    return Boolean(this.fechaInicialIso() && this.fechaFinalIso() && !this.rangoInvalido() && !this.cargando());
  });

  readonly etiquetaBotonConsultar = computed(() => (this.cargando() ? 'Consultando...' : 'Consultar'));

  readonly totalGestionadas = computed(() => {
    const r = this.revisiones();
    if (!r) return 0;
    return r.pendiente + r.aprobada + r.rechazado + r.cerrarporpago;
  });

  readonly totalMovimientosEstado = computed(() =>
    this.movimientosPorEstado().reduce((acc, item) => acc + item.cantidad, 0),
  );

  readonly totalIngresosInspeccion = computed(() =>
    this.ingresosPorInspeccion().reduce((acc, item) => acc + item.cantidad, 0),
  );

  readonly tieneDatos = computed(
    () =>
      this.revisiones() !== null ||
      this.movimientosPorEstado().length > 0 ||
      this.ingresosPorInspeccion().length > 0,
  );

  /** Gráfico 1: Barras de actividad personal (Pendientes, Aprobadas, Rechazadas, Cerradas por Cumplimiento) */
  readonly chartRevisionesOption = computed<EChartsCoreOption>(() => {
    const r = this.revisiones();
    const categorias = ['Pendientes', 'Aprobadas', 'Rechazadas', 'Cerradas por Cumplimiento'];
    const valores = r ? [r.pendiente, r.aprobada, r.rechazado, r.cerrarporpago] : [0, 0, 0, 0];
    const colores = ['#f59e0b', '#16a34a', '#dc2626', '#2563eb'];

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      grid: { left: '3%', right: '4%', bottom: '8%', top: '12%', containLabel: true },
      xAxis: {
        type: 'category',
        data: categorias,
        axisLabel: { interval: 0, fontSize: 12 },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
      },
      series: [
        {
          name: 'Cantidad',
          type: 'bar',
          barMaxWidth: 52,
          data: valores.map((value, idx) => ({
            value,
            itemStyle: { color: colores[idx], borderRadius: [6, 6, 0, 0] },
          })),
          label: { show: true, position: 'top', fontWeight: 'bold' },
        },
      ],
    };
  });

  /** Gráfico 2: Dona de Cantidad de Movimientos por Estado */
  readonly chartPorEstadoOption = computed<EChartsCoreOption>(() => {
    const data = this.movimientosPorEstado().map((item) => ({
      name: item.estado,
      value: item.cantidad,
    }));

    return {
      tooltip: {
        trigger: 'item',
        formatter: '{b}: <b>{c}</b> ({d}%)',
      },
      legend: {
        bottom: 0,
        type: 'scroll',
      },
      series: [
        {
          name: 'Movimientos por Estado',
          type: 'pie',
          radius: ['42%', '70%'],
          center: ['50%', '44%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: true, formatter: '{b}: {c}' },
          data,
        },
      ],
    };
  });

  /** Gráfico 3: Barras horizontales de Cantidad de Ingresos por Inspección */
  readonly chartPorInspeccionOption = computed<EChartsCoreOption>(() => {
    const ordenado = [...this.ingresosPorInspeccion()].sort((a, b) => a.cantidad - b.cantidad);

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      grid: { left: '3%', right: '8%', bottom: '6%', top: '6%', containLabel: true },
      xAxis: {
        type: 'value',
        minInterval: 1,
      },
      yAxis: {
        type: 'category',
        data: ordenado.map((item) => item.inspeccion),
        axisLabel: { fontSize: 12 },
      },
      series: [
        {
          name: 'Ingresos',
          type: 'bar',
          barMaxWidth: 28,
          data: ordenado.map((item) => item.cantidad),
          itemStyle: { color: '#0d6efd', borderRadius: [0, 6, 6, 0] },
          label: { show: true, position: 'right', fontWeight: 'bold' },
        },
      ],
    };
  });

  consultar(): void {
    this.validarCampos.set(true);
    const ini = this.fechaInicialIso();
    const fin = this.fechaFinalIso();
    if (!ini || !fin || this.rangoInvalido() || this.cargando()) {
      return;
    }

    this.cargando.set(true);
    this.error.set(null);

    this.indicadorService.consultarIndicadoresPersonales(ini, fin).subscribe({
      next: (res) => {
        this.revisiones.set(res.revisiones);
        this.movimientosPorEstado.set(res.movimientosPorEstado);
        this.ingresosPorInspeccion.set(res.ingresosPorInspeccion);
        this.error.set(res.mensaje ?? null);
        this.consultado.set(true);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('Ocurrió un error al consultar los indicadores personales.');
        this.consultado.set(true);
        this.cargando.set(false);
      },
    });
  }

  /** Convierte `dd/mm/aaaa` (o `aaaa-mm-dd`) a `aaaa-mm-dd`; devuelve null si es incompleta/inválida. */
  private aIso(valor: string): string | null {
    const limpio = valor.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(limpio)) {
      return limpio;
    }
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(limpio);
    if (!match) {
      return null;
    }
    const [, dd, mm, yyyy] = match;
    return `${yyyy}-${mm}-${dd}`;
  }

  private obtenerHoy(): string {
    return this.formatearFechaCalendario(new Date());
  }

  private obtenerPrimerDiaDelMes(): string {
    const hoy = new Date();
    return this.formatearFechaCalendario(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  }

  private formatearFechaCalendario(fecha: Date): string {
    const dd = String(fecha.getDate()).padStart(2, '0');
    const mm = String(fecha.getMonth() + 1).padStart(2, '0');
    const yyyy = fecha.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }
}
