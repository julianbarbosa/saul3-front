import { TextoCortoPipe } from '../pipes/texto-corto.pipe';
import { excedeLimiteTexto, recortarTexto } from './texto';

describe('excedeLimiteTexto', () => {
  it.each([
    [null, 5, false],
    [undefined, 5, false],
    ['', 5, false],
    ['12345', 5, false],
    ['123456', 5, true],
  ])('con %j y límite %d devuelve %s', (texto, limite, esperado) => {
    expect(excedeLimiteTexto(texto, limite)).toBe(esperado);
  });
});

describe('recortarTexto', () => {
  it('devuelve vacío cuando no hay texto', () => {
    expect(recortarTexto(null, 5)).toBe('');
    expect(recortarTexto(undefined, 5)).toBe('');
  });

  it('deja intacto el texto que no supera el límite', () => {
    expect(recortarTexto('hola', 5)).toBe('hola');
  });

  it('recorta el texto largo y quita el espacio final', () => {
    expect(recortarTexto('hola mundo', 5)).toBe('hola');
  });
});

describe('TextoCortoPipe', () => {
  it('recorta usando el límite recibido y agrega los puntos suspensivos', () => {
    expect(new TextoCortoPipe().transform('hola mundo', 7)).toBe('hola mu…');
  });

  it('no agrega puntos suspensivos cuando el texto cabe', () => {
    expect(new TextoCortoPipe().transform('hola', 7)).toBe('hola');
    expect(new TextoCortoPipe().transform(null, 7)).toBe('');
  });
});
