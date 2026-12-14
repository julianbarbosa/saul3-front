import {
  BloquePresentacion,
  VisitaCampo,
  VisitaCategoria,
  VisitaTabla,
} from '../../../core/interfaces/visita.interface';

/**
 * Cómo se acomodan los campos del formulario de visita en pantalla: imágenes con su
 * descripción, campos sueltos y tablas. Funciones puras: no consultan nada ni guardan estado.
 * `Gestion` las usa desde el HTML (con `memorizar` para no recalcular en cada pintado).
 */

/** Una imagen y la descripción que va debajo de ella (si la tiene). */
export interface ParRegistro {
  imagen: VisitaCampo;
  descripcion: VisitaCampo | null;
}

/** Celda de una fila de registros fotográficos, con sus clases de Bootstrap. */
export interface CeldaRegistro {
  campo: VisitaCampo;
  clase: string;
  /** Pone un salto de línea antes de la celda en escritorio (registro impar al final). */
  salto: boolean;
}

/** Grupo de campos: filas de registros fotográficos o campos sueltos. */
export interface BloqueCampos {
  id: number;
  filas: CeldaRegistro[][];
  campos: VisitaCampo[];
}

const CLASE_MEDIA_FILA = 'col-12 col-md-6';

export function esImagen(campo: VisitaCampo): boolean {
  return campo.tipo === 'imagen';
}

export function esTextoLargo(campo: VisitaCampo): boolean {
  return campo.tipo === 'texto-largo';
}

/** Texto sin espacios de más y en minúscula, para comparar etiquetas. */
export function normalizarTexto(texto: string): string {
  return texto.trim().toLocaleLowerCase('es').replace(/\s+/g, ' ');
}

export function mismoTexto(a: string, b: string): boolean {
  return normalizarTexto(a) === normalizarTexto(b);
}

/** Ancho en la grilla, decidido solo por el tipo de campo. */
export function claseColumna(campo: VisitaCampo): string {
  return esTextoLargo(campo) ? 'col-12' : CLASE_MEDIA_FILA;
}

/** Orden de tablas y campos. Si la categoría no trae bloques, se arma: primero la tabla. */
export function bloquesCategoria(categoria: VisitaCategoria): BloquePresentacion[] {
  if (categoria.bloques?.length) {
    return categoria.bloques;
  }
  return categoria.tabla
    ? [
        { tabla: categoria.tabla, campos: [] },
        { tabla: null, campos: camposFueraDeTabla(categoria) },
      ]
    : [{ tabla: null, campos: categoria.campos }];
}

/** Campos que no están en la tabla. La celda es el mismo objeto, así que no se pinta dos veces. */
export function camposFueraDeTabla(categoria: VisitaCategoria): VisitaCampo[] {
  const enTabla = new Set<VisitaCampo>();
  for (const fila of categoria.tabla?.filas ?? []) {
    for (const celda of fila.celdas) {
      if (celda) {
        enTabla.add(celda);
      }
    }
  }
  return categoria.campos.filter((campo) => !enTabla.has(campo));
}

/**
 * Agrupa los registros fotográficos de dos en dos (imagen con su descripción debajo) y deja
 * los demás campos sueltos, en el orden en que llegan.
 */
export function bloquesCampos(campos: VisitaCampo[]): BloqueCampos[] {
  const bloques: BloqueCampos[] = [];
  let pares: ParRegistro[] = [];
  const cerrarPares = (): void => {
    if (pares.length === 0) {
      return;
    }
    const filas: CeldaRegistro[][] = [];
    for (let indice = 0; indice < pares.length; indice += 2) {
      filas.push(celdasRegistro(pares[indice], pares[indice + 1]));
    }
    bloques.push({ id: filas[0][0].campo.id, filas, campos: [] });
    pares = [];
  };

  const descripciones = descripcionesDeImagenes(campos);
  const usadas = new Set(descripciones.values());
  for (const campo of campos) {
    if (usadas.has(campo)) {
      continue;
    }
    if (esImagen(campo)) {
      pares.push({ imagen: campo, descripcion: descripciones.get(campo) ?? null });
      continue;
    }
    cerrarPares();
    bloques.push({ id: campo.id, filas: [], campos: [campo] });
  }
  cerrarPares();
  return bloques;
}

/**
 * Descripción de cada imagen. Primero por número de registro en el código
 * (`v13_imagen_registro3` con `v13_descripcion_registro3`), porque algunos tipos de visita
 * traen las posiciones como imagen 1, imagen 2, descripción 1, descripción 2.
 * Si el código no trae número, se usa el campo de texto que sigue a la imagen.
 */
export function descripcionesDeImagenes(campos: VisitaCampo[]): Map<VisitaCampo, VisitaCampo> {
  const resultado = new Map<VisitaCampo, VisitaCampo>();
  const porNumero = new Map<string, VisitaCampo>();
  for (const campo of campos) {
    const numero = numeroRegistro(campo);
    const esDescripcion = normalizarTexto(campo.codigo ?? '').includes('descrip');
    if (numero && esDescripcion && !esImagen(campo)) {
      porNumero.set(numero, campo);
    }
  }
  const usadas = new Set<VisitaCampo>();
  for (const campo of campos) {
    const numero = esImagen(campo) ? numeroRegistro(campo) : null;
    const descripcion = numero ? porNumero.get(numero) : undefined;
    if (descripcion && !usadas.has(descripcion)) {
      resultado.set(campo, descripcion);
      usadas.add(descripcion);
    }
  }
  const reservadas = new Set(porNumero.values());
  campos.forEach((campo, indice) => {
    const siguiente = campos[indice + 1];
    if (
      esImagen(campo) &&
      !resultado.has(campo) &&
      siguiente &&
      !esImagen(siguiente) &&
      !usadas.has(siguiente) &&
      !reservadas.has(siguiente)
    ) {
      resultado.set(campo, siguiente);
      usadas.add(siguiente);
    }
  });
  return resultado;
}

/** Número final del código del campo (`..._registro3` → `3`), o null si no lo tiene. */
function numeroRegistro(campo: VisitaCampo): string | null {
  const coincidencia = /(\d+)$/.exec(normalizarTexto(campo.codigo ?? ''));
  return coincidencia ? String(Number(coincidencia[1])) : null;
}

/**
 * Imágenes en order-md-1/2 y descripciones en order-md-3/4. El orden del DOM
 * (imagen A, descripción A, imagen B, descripción B) es el de móvil.
 * Un registro solo conserva order-md-1/3; `salto` (order-md-2) baja su descripción bajo la imagen.
 * Si A no tiene descripción, la de B se corre con offset-md-6 para quedar bajo su imagen.
 */
function celdasRegistro(izquierda: ParRegistro, derecha?: ParRegistro): CeldaRegistro[] {
  const celdas: CeldaRegistro[] = [
    { campo: izquierda.imagen, clase: `${CLASE_MEDIA_FILA} order-md-1`, salto: false },
  ];
  if (izquierda.descripcion) {
    celdas.push({
      campo: izquierda.descripcion,
      clase: `${CLASE_MEDIA_FILA} order-md-3`,
      salto: !derecha,
    });
  }
  if (!derecha) {
    return celdas;
  }
  celdas.push({ campo: derecha.imagen, clase: `${CLASE_MEDIA_FILA} order-md-2`, salto: false });
  if (derecha.descripcion) {
    const desplazamiento = izquierda.descripcion ? '' : ' offset-md-6';
    celdas.push({
      campo: derecha.descripcion,
      clase: `${CLASE_MEDIA_FILA} order-md-4${desplazamiento}`,
      salto: false,
    });
  }
  return celdas;
}

/**
 * `titulo`: la API reserva una columna para el título de la fila y alguna fila lo trae.
 * Si la API no reserva esa columna, no se agrega ninguna (tampoco una de numeración "#").
 */
export function columnaTitulo(tabla: VisitaTabla): 'titulo' | null {
  return tabla.tituloIndependiente &&
    tabla.filas.some((fila) => normalizarTexto(fila.titulo).length > 0)
    ? 'titulo'
    : null;
}

export function encabezadosVisibles(tabla: VisitaTabla): string[] {
  if (tabla.tituloIndependiente && columnaTitulo(tabla) === null) {
    return tabla.encabezados.slice(1);
  }
  return tabla.encabezados;
}

export function esTablaCompacta(tabla: VisitaTabla): boolean {
  return encabezadosVisibles(tabla).length <= 4;
}

export function etiquetaColumna(tabla: VisitaTabla, indiceCelda: number): string {
  const desplazamiento = tabla.tituloIndependiente ? 1 : 0;
  return tabla.encabezados[indiceCelda + desplazamiento] ?? '';
}

/** Etiqueta propia del campo que no repite el encabezado ni el título de la fila. */
export function etiquetaAdicional(propia: string, encabezado: string, tituloFila: string): string {
  return mismoTexto(propia, encabezado) || mismoTexto(propia, tituloFila) ? '' : propia;
}

/** «Título de fila, Encabezado, Etiqueta» sin repetidos, para lectores de pantalla. */
export function etiquetaAccesible(
  tituloFila: string,
  encabezado: string,
  adicional: string,
): string {
  const unicas: string[] = [];
  for (const parte of [tituloFila, encabezado, adicional]) {
    const texto = parte.trim();
    if (texto && !unicas.some((existente) => mismoTexto(existente, texto))) {
      unicas.push(texto);
    }
  }
  return unicas.join(', ');
}

/**
 * Guarda el resultado por objeto (WeakMap): el HTML llama estas funciones en cada pintado y
 * así devuelven el mismo arreglo mientras el objeto no cambie (y Angular no repinta de más).
 */
export function memorizar<K extends object, V>(calcular: (clave: K) => V): (clave: K) => V {
  const guardados = new WeakMap<K, V>();
  return (clave: K): V => {
    if (!guardados.has(clave)) {
      guardados.set(clave, calcular(clave));
    }
    return guardados.get(clave) as V;
  };
}
