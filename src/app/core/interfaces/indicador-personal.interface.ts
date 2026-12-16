export interface RevisionesPersonalItem {
  colaborador: string;
  pendiente: number;
  aprobada: number;
  rechazado: number;
  cerrarporpago: number;
}

export interface MovimientoPorEstadoItem {
  estado: string;
  cantidad: number;
}

export interface IngresoPorInspeccionItem {
  inspeccion: string;
  cantidad: number;
}

export interface RespuestaIndicadorApi<T> {
  success: boolean;
  msg?: string;
  data?: T;
}

export interface IndicadorPersonalDashboardData {
  revisiones: RevisionesPersonalItem | null;
  movimientosPorEstado: MovimientoPorEstadoItem[];
  ingresosPorInspeccion: IngresoPorInspeccionItem[];
  mensaje?: string;
}
