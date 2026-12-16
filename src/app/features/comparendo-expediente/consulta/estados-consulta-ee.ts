import { SelectOption } from '../../../shared/components/select/select';

/** Filtro de estado «Radicado» (columna homónima solo aplica con este código). */
export const CODIGO_ESTADO_CONSULTA_RADICADO = 'radicado';

/** Códigos de `estado.codigo` admitidos en la consulta (paridad con saul3). */
const ICONO_ESTADO_USUARIO = 'person';

export const ESTADOS_CONSULTA_EE: readonly { value: string; label: string; icono?: string }[] = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'finalizado', label: 'Generado' },
  { value: 'aprobada', label: 'Aprobada' },
  { value: 'preaprobada', label: 'Por Firmar', icono: ICONO_ESTADO_USUARIO },
  { value: 'almacenado', label: 'Firmado' },
  { value: 'radicado', label: 'Radicado' },
  { value: 'error', label: 'Hallazgo', icono: ICONO_ESTADO_USUARIO },
  { value: 'devuelto', label: 'Devuelto', icono: ICONO_ESTADO_USUARIO },
];

export const OPCIONES_ESTADO_CONSULTA_EE: SelectOption[] = [
  { value: '', label: 'Todos los estados' },
  ...ESTADOS_CONSULTA_EE,
];