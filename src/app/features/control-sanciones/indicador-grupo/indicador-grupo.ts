import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import type { EChartsCoreOption } from 'echarts/core';
import { NgxEchartsDirective } from 'ngx-echarts';
import {
  IngresoPorInspeccionItem,
  MovimientoPorEstadoItem,
  RevisionesPersonalItem,
} from '../../../core/interfaces/indicador-personal.interface';
import { IndicadorGrupoService } from '../../../core/services/indicador-grupo.service';
import { Button } from '../../../shared/components/button/button';
import { Calendario } from '../../../shared/components/calendario/calendario';
import { PageHeader } from '../../../shared/components/header/header';
import { ColumnaTabla, Table } from '../../../shared/components/table/table';

@Component({
  selector: 'app-indicador-grupo',
  imports: [CommonModule, NgxEchartsDirective, PageHeader, Calendario, Button, Table],
  templateUrl: './indicador-grupo.html',
  styleUrl: './indicador-grupo.css',
})
export class IndicadorGrupo {
  private readonly indicadorService = inject(IndicadorGrupoService);

  readonly fechaInicial = signal<string>(this.obtenerPrimerDiaDelMes());
  readonly fechaFinal = signal<string>(this.obtenerHoy());

  readonly validarCampos = signal<boolean>(false);
  readonly cargando = signal<boolean>(false);
  readonly consultado = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  readonly revisionesPorFuncionario = signal<RevisionesPersonalItem[]>([]);
  readonly movimientosPorEstado = signal<MovimientoPorEstadoItem[]>([]);
  readonly ingresosPorInspeccion = signal<IngresoPorInspeccionItem[]>([]);

  readonly columnasPorFuncionario: ColumnaTabla[] = [
    { label: 'Colaborador', campo: 'colaborador', format: 'capitalize' },
    { label: 'Pendientes', campo: 'pendiente', className: 'text-center' },
    { label: 'Aprobadas', campo: 'aprobada', className: 'text-center' },
    { label: 'Rechazadas', campo: 'rechazado', className: 'text-center' },
    { label: 'Cerradas por cumplimiento', campo: 'cerrarporpago', className: 'text-center' },
  ];

  readonly columnasPorEstado: ColumnaTabla[] = [
    { label: 'Estado', campo: 'estado', format: 'capitalize'  },
    { label: 'Cantidad', campo: 'cantidad', className: 'text-center' },
  ];

  readonly columnasPorInspeccion: ColumnaTabla[] = [
    { label: 'Inspección', campo: 'inspeccion', format: 'capitalize'  },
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

  readonly totalMovimientosEstado = computed(() =>
    this.movimientosPorEstado().reduce((acc, item) => acc + item.cantidad, 0),
  );

  readonly totalIngresosInspeccion = computed(() =>
    this.ingresosPorInspeccion().reduce((acc, item) => acc + item.cantidad, 0),
  );

  readonly tieneDatos = computed(
    () =>
      this.revisionesPorFuncionario().length > 0 ||
      this.movimientosPorEstado().length > 0 ||
      this.ingresosPorInspeccion().length > 0,
  );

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
          name: 'Movimientos por estado',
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

    this.indicadorService.consultarIndicadoresGrupo(ini, fin).subscribe({
      next: (res) => {
        this.revisionesPorFuncionario.set(res.revisionesPorFuncionario);
        this.movimientosPorEstado.set(res.movimientosPorEstado);
        this.ingresosPorInspeccion.set(res.ingresosPorInspeccion);
        this.error.set(res.mensaje ?? null);
        this.consultado.set(true);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('Ocurrió un error al consultar los indicadores del grupo.');
        this.consultado.set(true);
        this.cargando.set(false);
      },
    });
  }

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