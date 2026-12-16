import {
  VisitaCampo,
  VisitaCategoria,
  VisitaTabla,
} from '../../../core/interfaces/visita.interface';
import { calcularArea, formatearArea } from '../gestion/calculadora-dimensiones';
import { sinTildes, tipoInput, valorCampo } from './campo-visita';
import { etiquetaColumna } from './distribucion-campos';

/**
 * «Dimensiones» y «Área» de Datos Presuntas Infracciones (Control Preventivo): qué campos
 * van juntos y qué área resulta de las dimensiones escritas. Funciones puras: la gestión
 * guarda el resultado y muestra los errores.
 */

/**
 * Las columnas se reconocen por el código del campo (infraccion1_areas…) o por el encabezado
 * de la columna («Dimensiones», «Área (m2)»), sin tildes ni mayúsculas. Solo se emparejan
 * dentro de la misma fila de la tabla.
 */
const CLAVE_COLUMNA_DIMENSIONES = 'dimension';
const CLAVE_COLUMNA_AREA = 'area';

/** Ejemplo que se muestra en un campo «Dimensiones» vacío. */
export const PLACEHOLDER_DIMENSIONES = 'Ej: (11,00 x 59,70) - 2';

/** Área calculada en el formato del campo «Área», o el error de las dimensiones escritas. */
export type AreaDeFila = { estado: 'ok'; area: string } | { estado: 'error'; mensaje: string };

function esColumna(campo: VisitaCampo, tabla: VisitaTabla, indice: number, clave: string): boolean {
  return [campo.codigo ?? '', etiquetaColumna(tabla, indice)].some((texto) =>
    sinTildes(texto)
      .replace(/[_\s]+/g, ' ')
      .includes(clave),
  );
}

/** Recorre las tablas del formulario y une, fila por fila, «Dimensiones» (id) con «Área». */
export function emparejarDimensionArea(categorias: VisitaCategoria[]): Map<number, VisitaCampo> {
  const pares = new Map<number, VisitaCampo>();
  for (const categoria of categorias) {
    const tablas = new Set<VisitaTabla>();
    if (categoria.tabla) {
      tablas.add(categoria.tabla);
    }
    for (const bloque of categoria.bloques ?? []) {
      if (bloque.tabla) {
        tablas.add(bloque.tabla);
      }
    }

    for (const tabla of tablas) {
      for (const fila of tabla.filas) {
        const indiceDimension = fila.celdas.findIndex(
          (celda, i) => celda !== null && esColumna(celda, tabla, i, CLAVE_COLUMNA_DIMENSIONES),
        );
        if (indiceDimension === -1) {
          continue;
        }
        const area = fila.celdas.find(
          (celda, i) =>
            celda !== null &&
            i !== indiceDimension &&
            esColumna(celda, tabla, i, CLAVE_COLUMNA_AREA),
        );
        const dimension = fila.celdas[indiceDimension];
        if (dimension && area) {
          pares.set(dimension.id, area);
        }
      }
    }
  }
  return pares;
}

/**
 * Área que corresponde al texto de «Dimensiones», en el formato del campo «Área»
 * (punto decimal si es numérico). Dimensiones vacías dan un área vacía.
 */
export function areaDesdeDimensiones(dimension: VisitaCampo, area: VisitaCampo): AreaDeFila {
  const resultado = calcularArea(valorCampo(dimension));
  if (resultado.estado === 'error') {
    return resultado;
  }
  return {
    estado: 'ok',
    area:
      resultado.estado === 'vacio'
        ? ''
        : formatearArea(resultado.area, tipoInput(area) === 'number'),
  };
}
