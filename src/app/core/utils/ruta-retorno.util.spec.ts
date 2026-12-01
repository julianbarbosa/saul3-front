import { rutaRetornoSegura } from './ruta-retorno.util';

describe('rutaRetornoSegura', () => {
  it.each(['/control-sanciones', '/visita/gestion?id=3', '/'])(
    'acepta la ruta interna %s',
    (ruta) => {
      expect(rutaRetornoSegura(ruta)).toBe(ruta);
    },
  );

  it.each([
    '//sitio-malicioso.com',
    '/\\sitio-malicioso.com',
    'https://sitio-malicioso.com',
    'main',
    '/ruta\nconSalto',
    '',
    null,
    undefined,
  ])('ignora el retorno no seguro %j', (ruta) => {
    expect(rutaRetornoSegura(ruta)).toBe('/main');
  });
});
