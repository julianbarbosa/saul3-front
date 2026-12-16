import { normalizarNombreCampo } from '../../../core/constants/visita-campos-obligatorios';
import { VisitaCampo } from '../../../core/interfaces/visita.interface';
import { Barrio } from '../../../core/services/catastro.service';

/**
 * Campos de barrio de los formularios de visita y lo que se llena al elegir un barrio.
 *
 * Los nombres se comparan normalizados (`normalizarNombreCampo`) contra label (parametro.label),
 * nombre y código de `itemvisita`, que cambian por formulario: v5 «Nombre barrio» (label
 * «BARRIO O URBANIZACIÓN»), v6 y v13 «Nombre barrio», v15 «Barrio» (label «BARRIO O
 * URBANIZACIÓN»); el código es «Codigo barrio» o «Código de barrio».
 * «Barrio o Sector» (barrio_sector) queda fuera: admite sectores que no están en catastro.
 */
const NOMBRES_CAMPO_BARRIO: ReadonlySet<string> = new Set([
  'barrio urbanizacion',
  'nombre barrio',
  'barrio',
]);
const NOMBRES_CAMPO_CODIGO_BARRIO: ReadonlySet<string> = new Set(['codigo barrio']);
const NOMBRES_CAMPO_COMUNA: ReadonlySet<string> = new Set(['comuna']);

/** Barrio elegido y los datos que se copian a «Código de barrio» y «Comuna». */
export interface SeleccionBarrio {
  nombre: string;
  /** Vacío si el nombre no está en catastro (valor antiguo conservado). */
  codigo: string;
  /** Vacío si el código no permite deducirla. */
  comuna: string;
}

function coincideNombre(campo: VisitaCampo, nombres: ReadonlySet<string>): boolean {
  return [campo.label, campo.nombre, campo.codigo]
    .map(normalizarNombreCampo)
    .some((nombre) => nombre.length > 0 && nombres.has(nombre));
}

/** El campo de barrio (preventivo o posterior) se muestra como lista de barrios de catastro. */
export function esCampoBarrio(campo: VisitaCampo): boolean {
  return coincideNombre(campo, NOMBRES_CAMPO_BARRIO);
}

export function esCampoCodigoBarrio(campo: VisitaCampo): boolean {
  return coincideNombre(campo, NOMBRES_CAMPO_CODIGO_BARRIO);
}

export function esCampoComuna(campo: VisitaCampo): boolean {
  return coincideNombre(campo, NOMBRES_CAMPO_COMUNA);
}

/** Nombres de barrio. Si el valor guardado no está en la lista, se conserva como opción. */
export function opcionesBarrio(barrios: readonly Barrio[], valorGuardado: string): string[] {
  const nombres = barrios.map((barrio) => barrio.nombre);
  return valorGuardado && !nombres.includes(valorGuardado) ? [valorGuardado, ...nombres] : nombres;
}

/** En Cali el código de barrio es CCBB: los dos primeros dígitos son la comuna (0608 → 6). */
export function comunaDeCodigoBarrio(codigo: string): string {
  if (codigo.length < 2) {
    return '';
  }
  const comuna = Number(codigo.slice(0, 2));
  return Number.isNaN(comuna) ? '' : String(comuna);
}

/** Código y comuna del barrio elegido; vacíos si el nombre no está en catastro. */
export function seleccionDeBarrio(barrios: readonly Barrio[], nombre: string): SeleccionBarrio {
  const barrio = barrios.find((b) => b.nombre === nombre);
  const codigo = String(barrio?.codigo ?? '').trim();
  return { nombre, codigo, comuna: comunaDeCodigoBarrio(codigo) };
}
