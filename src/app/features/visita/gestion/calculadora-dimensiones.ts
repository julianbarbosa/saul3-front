/**
 * Calculadora del campo «Dimensiones» de Datos Presuntas Infracciones.
 *
 * El visitador escribe las medidas como en el acta, por ejemplo `(11,00 MT X 59,70 MT) - 2`,
 * y el resultado va al campo «Área (m2)» de la misma fila. El texto de dimensiones se guarda
 * tal cual (sale en el informe); solo se calcula el área.
 *
 * Se acepta:
 * - números con coma o punto decimal (`11,00`, `59.70`, `1.234,50`);
 * - unidades que se ignoran: m, mt, mts, ml, m2, m², metro(s);
 * - operadores `+`, `-`, `x` / `X` / `×` / `*`, `/` y paréntesis.
 *
 * No usa `eval` ni `Function`: la expresión se recorre con un analizador propio.
 */

export type ResultadoDimensiones =
  | { estado: 'vacio' }
  | { estado: 'ok'; area: number }
  | { estado: 'error'; mensaje: string };

/** Límite para no procesar textos que no son medidas. */
const LONGITUD_MAXIMA = 200;

/** Unidades de medida que se quitan antes de calcular. La `x` después de la unidad se conserva. */
const UNIDADES = /(metros?|mts?|ml|m2|m²|m)\.?(?![a-wyz])/g;

const CARACTERES_VALIDOS = /^[\d.,+\-*/()\s]*$/;

export const MENSAJE_DIMENSION_INVALIDA =
  'Use solo números, unidades (m, mt) y los signos + - x / ( ). Ej: (11,00 x 59,70) - 2';

type Token =
  | { tipo: 'numero'; valor: number }
  | { tipo: 'operador'; valor: '+' | '-' | '*' | '/' }
  | { tipo: 'parentesis'; valor: '(' | ')' };

class ErrorExpresion extends Error {}

/** Texto de dimensiones → área en m², redondeada a 2 decimales. */
export function calcularArea(texto: string | null | undefined): ResultadoDimensiones {
  const original = (texto ?? '').trim();
  if (original === '') {
    return { estado: 'vacio' };
  }
  if (original.length > LONGITUD_MAXIMA) {
    return { estado: 'error', mensaje: `Las dimensiones no pueden pasar de ${LONGITUD_MAXIMA} caracteres.` };
  }

  const expresion = original
    .toLowerCase()
    .replace(UNIDADES, ' ')
    .replace(/[x×]/g, '*');

  if (!CARACTERES_VALIDOS.test(expresion)) {
    return { estado: 'error', mensaje: MENSAJE_DIMENSION_INVALIDA };
  }

  try {
    const area = new Analizador(tokens(expresion)).resolver();
    if (area < 0) {
      return { estado: 'error', mensaje: 'El área calculada no puede ser negativa.' };
    }
    return { estado: 'ok', area: redondear(area) };
  } catch (error) {
    if (error instanceof ErrorExpresion) {
      return { estado: 'error', mensaje: error.message };
    }
    throw error;
  }
}

/**
 * Área para guardar: 2 decimales, con coma como en los formularios de SAUL («755,35»).
 * Si el campo es numérico (input `number`) se usa punto, que es lo que acepta el navegador.
 */
export function formatearArea(area: number, conPunto = false): string {
  const texto = redondear(area).toFixed(2);
  return conPunto ? texto : texto.replace('.', ',');
}

function redondear(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function tokens(expresion: string): Token[] {
  const lista: Token[] = [];
  let i = 0;
  while (i < expresion.length) {
    const caracter = expresion[i];
    if (/\s/.test(caracter)) {
      i++;
    } else if (/[\d.,]/.test(caracter)) {
      const inicio = i;
      while (i < expresion.length && /[\d.,]/.test(expresion[i])) {
        i++;
      }
      lista.push({ tipo: 'numero', valor: numeroDesdeTexto(expresion.slice(inicio, i)) });
    } else if (caracter === '(' || caracter === ')') {
      lista.push({ tipo: 'parentesis', valor: caracter });
      i++;
    } else {
      lista.push({ tipo: 'operador', valor: caracter as '+' | '-' | '*' | '/' });
      i++;
    }
  }
  return lista;
}

/** «11,00» → 11; «59.70» → 59.7; «1.234,50» → 1234.5. */
function numeroDesdeTexto(texto: string): number {
  let normalizado = texto;
  if (texto.includes(',') && texto.includes('.')) {
    // Formato colombiano con miles: el punto separa miles y la coma los decimales.
    normalizado = texto.replace(/\./g, '').replace(',', '.');
  } else if (texto.includes(',')) {
    normalizado = texto.replace(',', '.');
  }

  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(normalizado)) {
    throw new ErrorExpresion(`El número «${texto}» no es válido.`);
  }
  return Number(normalizado);
}

/**
 * Analizador descendente:
 *   expresion := termino (('+' | '-') termino)*
 *   termino   := factor (('*' | '/') factor)*
 *   factor    := ('+' | '-') factor | numero | '(' expresion ')'
 */
class Analizador {
  private posicion = 0;

  constructor(private readonly lista: Token[]) {}

  resolver(): number {
    const valor = this.expresion();
    if (this.posicion < this.lista.length) {
      throw new ErrorExpresion('Revise las dimensiones: sobra un signo o un paréntesis.');
    }
    if (!Number.isFinite(valor)) {
      throw new ErrorExpresion('No fue posible calcular el área con esas dimensiones.');
    }
    return valor;
  }

  private expresion(): number {
    let valor = this.termino();
    let token = this.actual();
    while (token?.tipo === 'operador' && (token.valor === '+' || token.valor === '-')) {
      this.posicion++;
      const derecha = this.termino();
      valor = token.valor === '+' ? valor + derecha : valor - derecha;
      token = this.actual();
    }
    return valor;
  }

  private termino(): number {
    let valor = this.factor();
    let token = this.actual();
    while (token?.tipo === 'operador' && (token.valor === '*' || token.valor === '/')) {
      this.posicion++;
      const derecha = this.factor();
      if (token.valor === '/' && derecha === 0) {
        throw new ErrorExpresion('No se puede dividir entre cero.');
      }
      valor = token.valor === '*' ? valor * derecha : valor / derecha;
      token = this.actual();
    }
    return valor;
  }

  private factor(): number {
    const token = this.actual();
    if (token === undefined) {
      throw new ErrorExpresion('Las dimensiones están incompletas: falta un número al final.');
    }
    this.posicion++;

    if (token.tipo === 'numero') {
      return token.valor;
    }
    if (token.tipo === 'operador' && (token.valor === '+' || token.valor === '-')) {
      const valor = this.factor();
      return token.valor === '-' ? -valor : valor;
    }
    if (token.tipo === 'parentesis' && token.valor === '(') {
      const valor = this.expresion();
      const cierre = this.actual();
      if (cierre?.tipo !== 'parentesis' || cierre.valor !== ')') {
        throw new ErrorExpresion('Falta cerrar un paréntesis.');
      }
      this.posicion++;
      return valor;
    }
    throw new ErrorExpresion('Revise las dimensiones: hay un signo o un paréntesis fuera de lugar.');
  }

  private actual(): Token | undefined {
    return this.lista[this.posicion];
  }
}
