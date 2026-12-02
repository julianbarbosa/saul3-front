import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { descargarBlob } from './descarga-archivo.util';

describe('descargarBlob', () => {
  const urlTemporal = 'blob:http://localhost/archivo-temporal';
  const crearUrl = vi.fn<(blob: Blob) => string>();
  const liberarUrl = vi.fn<(url: string) => void>();
  const enlacesPulsados: HTMLAnchorElement[] = [];

  beforeEach(() => {
    vi.useFakeTimers();
    crearUrl.mockReset().mockReturnValue(urlTemporal);
    liberarUrl.mockReset();
    enlacesPulsados.length = 0;
    // jsdom no implementa estas funciones.
    URL.createObjectURL = crearUrl;
    URL.revokeObjectURL = liberarUrl;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      enlacesPulsados.push(this);
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('descarga el archivo con el nombre indicado y una sola pulsación', () => {
    const blob = new Blob(['contenido'], { type: 'application/pdf' });

    descargarBlob(blob, 'recibo-pago-7.pdf');

    expect(crearUrl).toHaveBeenCalledWith(blob);
    expect(enlacesPulsados).toHaveLength(1);
    expect(enlacesPulsados[0].download).toBe('recibo-pago-7.pdf');
    expect(enlacesPulsados[0].href).toBe(urlTemporal);
    expect(enlacesPulsados[0].rel).toBe('noopener');
  });

  it('retira el enlace temporal del DOM', () => {
    descargarBlob(new Blob(['x']), 'archivo.pdf');

    expect(document.body.querySelector('a[download="archivo.pdf"]')).toBeNull();
  });

  it('libera la URL temporal solo después del plazo', () => {
    descargarBlob(new Blob(['x']), 'archivo.pdf');

    expect(liberarUrl).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(liberarUrl).toHaveBeenCalledWith(urlTemporal);
  });
});
