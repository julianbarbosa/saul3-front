import { calendarioAIso, isoACalendario } from './fecha-calendario';

describe('fecha-calendario', () => {
  it('isoACalendario pasa «aaaa-mm-dd» a «dd/mm/aaaa»', () => {
    expect(isoACalendario('2026-10-20')).toBe('20/10/2026');
    expect(isoACalendario('')).toBe('');
    expect(isoACalendario(null)).toBe('');
    expect(isoACalendario('10/20/2026')).toBe('');
  });

  it('calendarioAIso pasa «dd/mm/aaaa» a «aaaa-mm-dd»', () => {
    expect(calendarioAIso('20/10/2026')).toBe('2026-10-20');
    expect(calendarioAIso('  ')).toBe('');
  });

  it('calendarioAIso devuelve null mientras la fecha está incompleta o no existe', () => {
    expect(calendarioAIso('20/10/20')).toBeNull();
    expect(calendarioAIso('31/02/2026')).toBeNull();
    expect(calendarioAIso('2026-10-20')).toBeNull();
  });
});
