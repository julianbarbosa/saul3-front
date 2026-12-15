import { VisitaCampo } from '../../../core/interfaces/visita.interface';
import { SelectOption } from '../../../shared/components/select/select';
import { calendarioAIso, isoACalendario } from '../../../shared/utils/fecha-calendario';
import { fechaParaInput, horaParaInput } from '../gestion/fecha-hora-visita';
import { esCampoBarrio } from './barrio-visita';
import { esImagen, esTextoLargo, normalizarTexto } from './distribucion-campos';

/**
 * Qué control pinta cada campo del formulario de visita y en qué formato recibe su valor.
 * Funciones puras: no guardan nada; la gestión decide cuándo enviar a saul3.
 */

/** Control con que se pinta un campo. El orden de `controlCampo` decide si un campo cabe en dos. */
export type ControlCampo =
  'barrio' | 'direccion' | 'select' | 'imagen' | 'fecha' | 'texto-largo' | 'input';

export function sinTildes(texto: string): string {
  return normalizarTexto(texto).normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Input nativo según el tipo de SAUL: `hora` → time, `numero`/`decimal` → number. `fecha` usa app-calendario. */
export function tipoInput(campo: VisitaCampo): 'text' | 'time' | 'number' {
  switch (campo.tipo) {
    case 'hora':
      return 'time';
    case 'numero':
    case 'decimal':
      return 'number';
    default:
      return 'text';
  }
}

/**
 * Campos que usan el plugin de nomenclatura: tipo `direccion` (como en SAUL, registrarVisita) o
 * campos de texto corto o largo cuyo código contiene «direccion» (v5/v6/v13/v15_direccion_proyecto,
 * «Dirección del Predio» de Control Preventivo es texto-largo…). Es la misma regla con que el
 * backend los copia a visita.direccion_queja (AlmacenarVisitaService).
 */
export function esDireccion(campo: VisitaCampo): boolean {
  if (campo.tipo === 'direccion') {
    return true;
  }
  const esTexto =
    campo.tipo !== 'select-one' &&
    campo.tipo !== 'fecha' &&
    !esImagen(campo) &&
    tipoInput(campo) === 'text';
  return esTexto && sinTildes(campo.codigo ?? '').includes('direccion');
}

export function controlCampo(campo: VisitaCampo): ControlCampo {
  if (esCampoBarrio(campo)) {
    return 'barrio';
  }
  if (esDireccion(campo)) {
    return 'direccion';
  }
  if (campo.tipo === 'select-one') {
    return 'select';
  }
  if (esImagen(campo)) {
    return 'imagen';
  }
  if (campo.tipo === 'fecha') {
    return 'fecha';
  }
  if (esTextoLargo(campo)) {
    return 'texto-largo';
  }
  return 'input';
}

export function labelCampo(campo: VisitaCampo): string {
  return (campo.label?.trim() || campo.nombre).trim();
}

export function valorCampo(campo: VisitaCampo): string {
  if (campo.valor === null || campo.valor === undefined) {
    return '';
  }
  return String(campo.valor);
}

/** Valor en el formato que entiende el input nativo de hora ("14:30"). */
export function valorInput(campo: VisitaCampo): string {
  return campo.tipo === 'hora' ? horaParaInput(campo.valor) : valorCampo(campo);
}

/** Valor guardado (ISO o «10/20/2026» de SAUL) → «20/10/2026» para app-calendario. */
export function valorFecha(campo: VisitaCampo): string {
  return isoACalendario(fechaParaInput(campo.valor));
}

/**
 * Fecha ISO que hay que guardar cuando app-calendario avisa un cambio, o `null` si no hay que
 * guardar: mientras se escribe la fecha está incompleta, y si no cambió no se envía de nuevo.
 */
export function fechaParaGuardar(campo: VisitaCampo, texto: string): string | null {
  const iso = calendarioAIso(texto);
  return iso === null || iso === fechaParaInput(campo.valor) ? null : iso;
}

export function opcionesSelect(campo: VisitaCampo): SelectOption[] {
  const valor = valorCampo(campo);
  if (campo.opcionesDominio && campo.opcionesDominio.length > 0) {
    // Como SAUL: se ve el nombre del dominio y se guarda su id. Un valor guardado que no está en
    // la lista (dato viejo o de prueba) se conserva para no perderlo al editar; «0» es «sin dato».
    const existe = campo.opcionesDominio.some((opcion) => opcion.value === valor);
    return valor && valor !== '0' && !existe
      ? [{ value: valor, label: valor }, ...campo.opcionesDominio]
      : campo.opcionesDominio;
  }
  if (campo.opciones && campo.opciones.length > 0) {
    return campo.opciones;
  }
  if (campo.dominio === 'siono') {
    return ['Si', 'No'];
  }
  return valor ? [valor] : [];
}
