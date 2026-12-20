import { ColumnaTabla } from '../../../shared/components/table/table';

/** Tipo + número de documento para la columna compuesta (campo derivado en el front). */
export const CAMPO_IDENTIFICACION_COMPUESTA = 'identificacion_completa';

const COLUMNA_RADICADO: ColumnaTabla = {
  label: 'Radicado',
  campo: 'radicado',
  className: 'text-nowrap',
};

const COLUMNAS_TRAS_CONSECUTIVO_AUTO: ColumnaTabla[] = [
  { label: 'Fecha decisión', campo: 'fecha_decision', className: 'text-nowrap' },
  { label: 'Estado actual', campo: 'estado_actual', className: 'text-nowrap' },
];

const COLUMNAS_INICIO_REPORTE_EE: ColumnaTabla[] = [
  { label: 'Expediente', campo: 'expediente', className: 'text-nowrap' },
  { label: 'Fecha hechos', campo: 'fecha_hechos', className: 'text-nowrap' },
  { label: 'Identificación', campo: CAMPO_IDENTIFICACION_COMPUESTA, className: 'text-nowrap' },
  { label: 'Infractor', campo: 'infractor' },
  { label: 'Consecutivo expediente', campo: 'consecutivo_expediente', className: 'text-nowrap' },
  { label: 'Consecutivo auto', campo: 'consecutivo_auto', className: 'text-nowrap' },
];

/** Columnas visibles del reporte (claves en minúsculas, alineadas con la API). */
export const COLUMNAS_REPORTE_EE_GENERADOS: ColumnaTabla[] = [
  ...COLUMNAS_INICIO_REPORTE_EE,
  COLUMNA_RADICADO,
  ...COLUMNAS_TRAS_CONSECUTIVO_AUTO,
];

export function textoIdentificacionCompuesta(
  tipoId: unknown,
  identificacion: unknown,
): string | null {
  const tipo = String(tipoId ?? '').trim();
  const numero = String(identificacion ?? '').trim();
  if (tipo === '' && numero === '') {
    return null;
  }
  if (tipo !== '' && numero !== '') {
    return `${tipo} ${numero}`;
  }

  return tipo || numero;
}

export function enriquecerFilasReporteEe(
  registros: Record<string, unknown>[],
): Record<string, unknown>[] {
  return registros.map((fila) => ({
    ...fila,
    [CAMPO_IDENTIFICACION_COMPUESTA]: textoIdentificacionCompuesta(fila['tipo_id'], fila['identificacion']),
  }));
}

export function comparendoIdDeFila(fila: Record<string, unknown>): number | null {
  const raw = fila['comparendo_id'] ?? fila['comparendoId'];
  const id = Number(raw);
  return Number.isFinite(id) && id > 0 ? id : null;
}