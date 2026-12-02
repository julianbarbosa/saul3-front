import { AFechaPipe } from '../pipes/a-fecha.pipe';
import { convertirAFecha } from './fecha';

describe('convertirAFecha', () => {
  it.each([null, undefined, '', 'N/A', 'texto inválido'])('devuelve null para %j', (valor) => {
    expect(convertirAFecha(valor)).toBeNull();
  });

  it('usa las 12:00 cuando llega solo la fecha, para que la zona horaria no cambie el día', () => {
    const fecha = convertirAFecha('2024-03-05');

    expect(fecha).toEqual(new Date(2024, 2, 5, 12, 0, 0));
  });

  it('acepta la fecha con hora separada por espacio (formato del API)', () => {
    expect(convertirAFecha('2024-03-05 14:30:00')).toEqual(new Date(2024, 2, 5, 14, 30, 0));
  });

  it('acepta la fecha con hora en formato ISO', () => {
    expect(convertirAFecha('2024-03-05T14:30:00')).toEqual(new Date(2024, 2, 5, 14, 30, 0));
  });
});

describe('AFechaPipe', () => {
  const pipe = new AFechaPipe();

  it('delega en convertirAFecha', () => {
    expect(pipe.transform('2024-03-05 14:30:00')).toEqual(convertirAFecha('2024-03-05 14:30:00'));
    expect(pipe.transform(null)).toBeNull();
  });
});
