import { esMarcaRequerido, normalizarNombreCampo } from './visita-campos-obligatorios';

describe('visita-campos-obligatorios', () => {
  describe('normalizarNombreCampo', () => {
    it('ignora tildes, mayúsculas, signos y palabras vacías', () => {
      expect(normalizarNombreCampo('Fecha de Visita')).toBe('fecha visita');
      expect(normalizarNombreCampo('FECHA_VISITA')).toBe('fecha visita');
      expect(normalizarNombreCampo('Matrícula inmobiliaria:')).toBe('matricula inmobiliaria');
      expect(normalizarNombreCampo('¿Existe proceso constructivo y/o demolición?')).toBe(
        'existe proceso constructivo demolicion',
      );
    });

    it('devuelve cadena vacía para null/undefined', () => {
      expect(normalizarNombreCampo(null)).toBe('');
      expect(normalizarNombreCampo(undefined)).toBe('');
    });
  });

  it('esMarcaRequerido interpreta los formatos del API', () => {
    expect([true, 1, '1', 'true', 'SI', 'sí'].every(esMarcaRequerido)).toBe(true);
    expect([false, 0, '0', 'no', '', null, undefined, {}].some(esMarcaRequerido)).toBe(false);
  });
});
