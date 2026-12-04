import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RecaptchaV3Service } from './recaptcha-v3.service';

describe('RecaptchaV3Service', () => {
  let service: RecaptchaV3Service;

  beforeEach(() => {
    delete window.grecaptcha;
    document.getElementById('google-recaptcha-v3')?.remove();

    TestBed.configureTestingModule({});
    service = TestBed.inject(RecaptchaV3Service);
  });

  afterEach(() => {
    delete window.grecaptcha;
    document.getElementById('google-recaptcha-v3')?.remove();
    vi.restoreAllMocks();
  });

  it('limpia el script y permite reintentar si falla la carga inicial de Google reCAPTCHA', async () => {
    const primerIntento = service.execute('api_access');
    const scriptFallido = document.getElementById('google-recaptcha-v3') as HTMLScriptElement | null;
    expect(scriptFallido).not.toBeNull();

    scriptFallido!.onerror?.(new Event('error'));

    await expect(primerIntento).rejects.toThrow('No se pudo cargar el script de reCAPTCHA');
    expect(document.getElementById('google-recaptcha-v3')).toBeNull();

    // Segundo intento vuelve a inyectar el script y resuelve correctamente
    const segundoIntento = service.execute('api_access');
    const scriptNuevo = document.getElementById('google-recaptcha-v3') as HTMLScriptElement | null;
    expect(scriptNuevo).not.toBeNull();

    window.grecaptcha = {
      ready: (cb) => cb(),
      execute: vi.fn().mockResolvedValue('token-reintento-ok'),
    };
    scriptNuevo!.onload?.(new Event('load'));

    await expect(segundoIntento).resolves.toBe('token-reintento-ok');
  });
});
