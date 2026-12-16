import { afterEach, describe, expect, it, vi } from 'vitest';

import { diagnostico } from './diagnostico';

describe('diagnostico', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('en local escribe la frase y el código HTTP, sin el cuerpo del error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    diagnostico('error', 'Fallo de consulta', {
      status: 500,
      error: { token: 'secreto', formulario: { cedula: '123' } },
    });
    expect(error).toHaveBeenCalledOnce();
    expect(String(error.mock.calls[0][0])).toBe('Fallo de consulta HTTP 500');
    expect(String(error.mock.calls[0][0])).not.toContain('secreto');
    expect(String(error.mock.calls[0][0])).not.toContain('cedula');
  });

  it('conserva warn y log como niveles distintos', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    diagnostico('warn', 'Aviso de maquetación');
    diagnostico('log', 'Inicio de validación');
    diagnostico('info', 'Aviso informativo');
    diagnostico('debug', 'Detalle de depuración');
    expect(warn).toHaveBeenCalledWith('Aviso de maquetación');
    expect(log).toHaveBeenCalledWith('Inicio de validación');
    expect(info).toHaveBeenCalledWith('Aviso informativo');
    expect(debug).toHaveBeenCalledWith('Detalle de depuración');
  });
});
