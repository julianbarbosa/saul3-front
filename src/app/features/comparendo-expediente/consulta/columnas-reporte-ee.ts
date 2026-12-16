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
  { label: 'Fecha última actualización', campo: 'fecha_ultima_actualizacion', className: 'text-nowrap' },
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
export function columnasReporteEeGenerados(mostrarColumnaRadicado: boolean): ColumnaTabla[] {
  return [
    ...COLUMNAS_INICIO_REPORTE_EE,
    ...(mostrarColumnaRadicado ? [COLUMNA_RADICADO] : []),
    ...COLUMNAS_TRAS_CONSECUTIVO_AUTO,
  ];
}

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

const MESES_CONSTANCIA = [
  'ENERO',
  'FEBRERO',
  'MARZO',
  'ABRIL',
  'MAYO',
  'JUNIO',
  'JULIO',
  'AGOSTO',
  'SEPTIEMBRE',
  'OCTUBRE',
  'NOVIEMBRE',
  'DICIEMBRE',
] as const;

function partesFechaParaConstancia(
  fechaTexto: unknown,
): { dia: string; mes: string; anio: string } | null {
  const raw = String(fechaTexto ?? '').trim();
  if (raw === '') {
    return null;
  }
  const soloFecha = raw.split(/\s+/)[0] ?? '';
  const segmentos = soloFecha.split('/');
  if (segmentos.length !== 3) {
    return null;
  }
  const diaNum = Number.parseInt(segmentos[0] ?? '', 10);
  const mesNum = Number.parseInt(segmentos[1] ?? '', 10);
  const anio = (segmentos[2] ?? '').trim();
  if (!Number.isFinite(diaNum) || mesNum < 1 || mesNum > 12 || anio === '') {
    return null;
  }

  return {
    dia: String(diaNum),
    mes: MESES_CONSTANCIA[mesNum - 1],
    anio,
  };
}

/** Texto estándar para imposición de medida correctiva (portapapeles). */
export function textoMedidaCorrectivaConstancia(fila: Record<string, unknown>): string {
  const numero =
    String(fila['consecutivo_auto'] ?? '')
      .trim() || 'XXXX';

  const fechaFuente = fila['fecha_firmeza'] ?? fila['fecha_decision'];
  const partes = partesFechaParaConstancia(fechaFuente);
  const tramoFecha = partes
    ? `DEL ${partes.dia} DE ${partes.mes} DEL ${partes.anio}`
    : 'DEL XXX DE XXX DEL 2026';

  return `MEDIANTE CONSTANCIA DE FIRMEZA N° ${numero} ${tramoFecha}\nSE IMPONE MEDIDA CORRECTIVA`;
}

export async function copiarTextoMedidaCorrectiva(fila: Record<string, unknown>): Promise<void> {
  const texto = textoMedidaCorrectivaConstancia(fila);
  await navigator.clipboard.writeText(texto);
}