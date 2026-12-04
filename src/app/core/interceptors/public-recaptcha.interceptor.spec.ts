import { HttpClient, HttpErrorResponse, HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { environment } from '../../../environments/environment';
import {
  AUTH_COOKIE_KEY,
  AUTH_REFRESH_COOKIE_KEY,
  AUTH_TOKEN_COOKIE_KEY,
} from '../constants/auth-cookie-keys';
import { RECAPTCHA_TOKEN_COOKIE_KEY, RECAPTCHA_TOKEN_HEADER } from '../constants/recaptcha.constants';
import { RecaptchaV3Service } from '../services/recaptcha-v3.service';
import { getAuthCookie } from '../utils/auth-cookie.util';
import { publicRecaptchaInterceptor } from './public-recaptcha.interceptor';

const clearCookies = () => {
  for (const key of [AUTH_COOKIE_KEY, AUTH_TOKEN_COOKIE_KEY, AUTH_REFRESH_COOKIE_KEY, RECAPTCHA_TOKEN_COOKIE_KEY]) {
    document.cookie = `${key}=; Max-Age=0; path=/`;
  }
};

describe('publicRecaptchaInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let recaptchaV3: { execute: ReturnType<typeof vi.fn> };
  const originalRecaptchaEnabled = environment.RECAPTCHA_ENABLED;

  beforeEach(() => {
    clearCookies();
    environment.RECAPTCHA_ENABLED = true;
    recaptchaV3 = { execute: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([publicRecaptchaInterceptor])),
        provideHttpClientTesting(),
        { provide: RecaptchaV3Service, useValue: recaptchaV3 },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    clearCookies();
    environment.RECAPTCHA_ENABLED = originalRecaptchaEnabled;
    vi.restoreAllMocks();
  });

  it('genera un token reCAPTCHA fresco en cada petición ciudadana y NO lo persiste en cookie', async () => {
    recaptchaV3.execute
      .mockResolvedValueOnce('captcha-fresco-1')
      .mockResolvedValueOnce('captcha-fresco-2');

    const p1 = firstValueFrom(http.get(`${environment.SAUL3_API_URL}/tercero/tipodocidentificacionrnmc`));
    await Promise.resolve();
    const req1 = httpMock.expectOne(`${environment.SAUL3_API_URL}/tercero/tipodocidentificacionrnmc`);
    expect(req1.request.headers.get(RECAPTCHA_TOKEN_HEADER)).toBe('captcha-fresco-1');
    req1.flush({ ok: true });
    await p1;

    const p2 = firstValueFrom(http.get(`${environment.SAUL3_API_URL}/tercero/tipodocidentificacionrnmc`));
    await Promise.resolve();
    const req2 = httpMock.expectOne(`${environment.SAUL3_API_URL}/tercero/tipodocidentificacionrnmc`);
    expect(req2.request.headers.get(RECAPTCHA_TOKEN_HEADER)).toBe('captcha-fresco-2');
    req2.flush({ ok: true });
    await p2;

    expect(recaptchaV3.execute).toHaveBeenCalledTimes(2);
    expect(getAuthCookie(RECAPTCHA_TOKEN_COOKIE_KEY)).toBeNull();
  });

  it('falla cerrado (403) si RecaptchaV3Service.execute falla y NO reutiliza tokens viejos', async () => {
    document.cookie = `${RECAPTCHA_TOKEN_COOKIE_KEY}=token-viejo-usado; path=/`;
    recaptchaV3.execute.mockRejectedValue(new Error('grecaptcha no disponible'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    let errorCapturado: HttpErrorResponse | undefined;
    try {
      await firstValueFrom(http.get(`${environment.SAUL3_API_URL}/comparendo/identificacion/123/CC`));
    } catch (err) {
      errorCapturado = err as HttpErrorResponse;
    }

    expect(errorCapturado?.status).toBe(403);
    httpMock.expectNone(`${environment.SAUL3_API_URL}/comparendo/identificacion/123/CC`);
  });

  it('NUNCA adjunta X-Recaptcha-Token si la petición ya tiene header Authorization', async () => {
    const promesa = firstValueFrom(
      http.get(`${environment.SAUL3_API_URL}/comparendo/identificacion/123/CC`, {
        headers: new HttpHeaders({ Authorization: 'Bearer token-manual' }),
      }),
    );

    const req = httpMock.expectOne(`${environment.SAUL3_API_URL}/comparendo/identificacion/123/CC`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-manual');
    expect(req.request.headers.has(RECAPTCHA_TOKEN_HEADER)).toBe(false);
    expect(recaptchaV3.execute).not.toHaveBeenCalled();

    req.flush({ ok: true });
    await promesa;
  });

  it('NO ejecuta reCAPTCHA en /auth/login, /auth/refresh, /auth/logout ni /usuario/permisos', async () => {
    const rutas = ['/auth/login', '/auth/refresh', '/auth/logout', '/usuario/permisos'];

    for (const ruta of rutas) {
      const url = `${environment.SAUL3_API_URL}${ruta}`;
      const promesa = firstValueFrom(http.get(url));
      const req = httpMock.expectOne(url);
      expect(req.request.headers.has(RECAPTCHA_TOKEN_HEADER)).toBe(false);
      req.flush({ ok: true });
      await promesa;
    }

    expect(recaptchaV3.execute).not.toHaveBeenCalled();
  });

  it('NO envía token guardado de cookie cuando RECAPTCHA_ENABLED es false', async () => {
    environment.RECAPTCHA_ENABLED = false;
    document.cookie = `${RECAPTCHA_TOKEN_COOKIE_KEY}=token-viejo; path=/`;

    const promesa = firstValueFrom(http.get(`${environment.SAUL3_API_URL}/tercero/tipodocidentificacionrnmc`));
    const req = httpMock.expectOne(`${environment.SAUL3_API_URL}/tercero/tipodocidentificacionrnmc`);

    expect(req.request.headers.has(RECAPTCHA_TOKEN_HEADER)).toBe(false);
    expect(recaptchaV3.execute).not.toHaveBeenCalled();

    req.flush({ ok: true });
    await promesa;
  });
});
