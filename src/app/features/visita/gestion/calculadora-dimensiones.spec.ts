import { calcularArea, formatearArea, MENSAJE_DIMENSION_INVALIDA } from './calculadora-dimensiones';

describe('calculadora-dimensiones', () => {
  it.each([
    ['(11,00 MT X 59,70 MT) - 2', 654.7],
    ['11,00 x 59,70', 656.7],
    ['11 X 59.70', 656.7],
    ['11mt x 59,7mts', 656.7],
    ['5 m × 4 m', 20],
    ['5 * 4 + 3 x 2', 26],
    ['(5 + 3) x 2', 16],
    ['10 / 4', 2.5],
    ['1.234,50 x 2', 2469],
    ['755,35', 755.35],
    ['2,333 x 3', 7],
    ['-2 + 5', 3],
    ['  12,5 M2  ', 12.5],
    ['3 metros x 4 metros', 12],
  ])('calcularArea(%j) → %d', (texto, esperado) => {
    expect(calcularArea(texto)).toEqual({ estado: 'ok', area: esperado });
  });

  it.each(['', '   ', null, undefined])('sin dimensiones (%j) no calcula', (texto) => {
    expect(calcularArea(texto)).toEqual({ estado: 'vacio' });
  });

  it.each([
    ['(11,00 MT X 59,70 MT) - 2 +', 'Las dimensiones están incompletas: falta un número al final.'],
    ['(5 + 3 x 2', 'Falta cerrar un paréntesis.'],
    ['5 + 3)', 'Revise las dimensiones: sobra un signo o un paréntesis.'],
    ['5 / 0', 'No se puede dividir entre cero.'],
    ['2 - 10', 'El área calculada no puede ser negativa.'],
    ['5 x * 4', 'Revise las dimensiones: hay un signo o un paréntesis fuera de lugar.'],
    ['1,2,3', 'El número «1,2,3» no es válido.'],
    ['diez x 4', MENSAJE_DIMENSION_INVALIDA],
    ['alert(1)', MENSAJE_DIMENSION_INVALIDA],
  ])('calcularArea(%j) avisa el error', (texto, mensaje) => {
    expect(calcularArea(texto)).toEqual({ estado: 'error', mensaje });
  });

  it('no procesa textos demasiado largos', () => {
    expect(calcularArea('1 + '.repeat(60) + '1').estado).toBe('error');
  });

  it('formatea el área con coma (texto) o con punto (input numérico)', () => {
    expect(formatearArea(755.35)).toBe('755,35');
    expect(formatearArea(20)).toBe('20,00');
    expect(formatearArea(654.7, true)).toBe('654.70');
  });
});
