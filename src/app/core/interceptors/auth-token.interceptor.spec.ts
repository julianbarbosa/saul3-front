import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { environment } from '../../../environments/environment';
import {
  AUTH_COOKIE_KEY,
  AUTH_REFRESH_COOKIE_KEY,
  AUTH_REFRESH_EXPIRES_COOKIE_KEY,
  AUTH_TOKEN_COOKIE_KEY,
  AUTH_TOKEN_EXPIRES_COOKIE_KEY,
  AUTH_TOKEN_TYPE_COOKIE_KEY,
} from '../constants/auth-cookie-keys';
import { RECAPTCHA_TOKEN_HEADER } from '../constants/recaptcha.constants';
import { AuthService } from '../services/auth.service';
import { RecaptchaV3Service } from '../services/recaptcha-v3.service';
import { authTokenInterceptor } from './auth-token.interceptor';
import { publicRecaptchaInterceptor } from './public-recaptcha.interceptor';

const clearCookies = () => {
  for (const key of [
    AUTH_COOKIE_KEY,
    AUTH_TOKEN_COOKIE_KEY,
    AUTH_TOKEN_TYPE_COOKIE_KEY,
    AUTH_REFRESH_COOKIE_KEY,
    AUTH_TOKEN_EXPIRES_COOKIE_KEY,
    AUTH_REFRESH_EXPIRES_COOKIE_KEY,
  ]) {
    document.cookie = `${key}=; Max-Age=0; path=/`;
  }
};

describe('authTokenInterceptor + cadena dual', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let auth: AuthService;
  let recaptchaV3: { execute: ReturnType<typeof vi.fn> };
  const originalRecaptchaEnabled = environment.RECAPTCHA_ENABLED;

  beforeEach(() => {
    clearCookies();
    environment.RECAPTCHA_ENABLED = true;
    recaptchaV3 = { execute: vi.fn().mockResolvedValue('captcha-fresco') };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authTokenInterceptor, publicRecaptchaInterceptor])),
        provideHttpClientTesting(),
        { provide: RecaptchaV3Service, useValue: recaptchaV3 },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
    clearCookies();
    environment.RECAPTCHA_ENABLED = originalRecaptchaEnabled;
    vi.restoreAllMocks();
  });

  it('adjunta Authorization con access token vigente y NO ejecuta reCAPTCHA', async () => {
    document.cookie = `${AUTH_COOKIE_KEY}=true; path=/`;
    document.cookie = `${AUTH_TOKEN_COOKIE_KEY}=token-vigente; path=/`;
    document.cookie = `${AUTH_TOKEN_EXPIRES_COOKIE_KEY}=${Date.now() + 60_000}; path=/`;

    const promesa = firstValueFrom(http.get(`${environment.SAUL3_API_URL}/comparendo/identificacion/123/CC`));
    const req = httpMock.expectOne(`${environment.SAUL3_API_URL}/comparendo/identificacion/123/CC`);

    expect(req.request.headers.get('Authorization')).toBe('Bearer token-vigente');
    expect(req.request.headers.has(RECAPTCHA_TOKEN_HEADER)).toBe(false);
    expect(recaptchaV3.execute).not.toHaveBeenCalled();

    req.flush({ ok: true });
    await promesa;
  });

  it('refresca antes de enviar si el access token venció y NO cae a reCAPTCHA', async () => {
    document.cookie = `${AUTH_COOKIE_KEY}=true; path=/`;
    document.cookie = `${AUTH_TOKEN_COOKIE_KEY}=token-viejo; path=/`;
    document.cookie = `${AUTH_TOKEN_EXPIRES_COOKIE_KEY}=${Date.now() - 10_000}; path=/`;
    document.cookie = `${AUTH_REFRESH_COOKIE_KEY}=refresh-vigente; path=/`;
    document.cookie = `${AUTH_REFRESH_EXPIRES_COOKIE_KEY}=${Date.now() + 60_000}; path=/`;

    const refreshSpy = vi.spyOn(auth, 'refrescarToken').mockReturnValue(of('token-nuevo'));

    const promesa = firstValueFrom(http.get(`${environment.SAUL3_API_URL}/comparendo/identificacion/123/CC`));
    const req = httpMock.expectOne(`${environment.SAUL3_API_URL}/comparendo/identificacion/123/CC`);

    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-nuevo');
    expect(req.request.headers.has(RECAPTCHA_TOKEN_HEADER)).toBe(false);
    expect(recaptchaV3.execute).not.toHaveBeenCalled();

    req.flush({ ok: true });
    await promesa;
  });

  it('cierra sesión y devuelve 401 si access y refresh están vencidos sin degradar a ciudadano', async () => {
    document.cookie = `${AUTH_COOKIE_KEY}=true; path=/`;
    document.cookie = `${AUTH_TOKEN_COOKIE_KEY}=token-viejo; path=/`;
    document.cookie = `${AUTH_TOKEN_EXPIRES_COOKIE_KEY}=${Date.now() - 10_000}; path=/`;
    document.cookie = `${AUTH_REFRESH_COOKIE_KEY}=refresh-vencido; path=/`;
    document.cookie = `${AUTH_REFRESH_EXPIRES_COOKIE_KEY}=${Date.now() - 10_000}; path=/`;

    const cerrarSpy = vi.spyOn(auth, 'cerrarSesionPorExpiracion').mockImplementation(() => {});

    let errorCapturado: HttpErrorResponse | undefined;
    try {
      await firstValueFrom(http.get(`${environment.SAUL3_API_URL}/comparendo/identificacion/123/CC`));
    } catch (err) {
      errorCapturado = err as HttpErrorResponse;
    }

    expect(errorCapturado?.status).toBe(401);
    expect(cerrarSpy).toHaveBeenCalledTimes(1);
    expect(recaptchaV3.execute).not.toHaveBeenCalled();
  });

  it('cierra sesión si falta access token pero hay sesión iniciada sin refresh válido (no degrada a ciudadano)', async () => {
    document.cookie = `${AUTH_COOKIE_KEY}=true; path=/`;
    const cerrarSpy = vi.spyOn(auth, 'cerrarSesionPorExpiracion').mockImplementation(() => {});

    let errorCapturado: HttpErrorResponse | undefined;
    try {
      await firstValueFrom(http.get(`${environment.SAUL3_API_URL}/comparendo/identificacion/123/CC`));
    } catch (err) {
      errorCapturado = err as HttpErrorResponse;
    }

    expect(errorCapturado?.status).toBe(401);
    expect(cerrarSpy).toHaveBeenCalledTimes(1);
    expect(recaptchaV3.execute).not.toHaveBeenCalled();
  });

  it('cierra sesión si tras refrescar el servidor sigue respondiendo 401', async () => {
    document.cookie = `${AUTH_COOKIE_KEY}=true; path=/`;
    document.cookie = `${AUTH_TOKEN_COOKIE_KEY}=token-vigente; path=/`;
    document.cookie = `${AUTH_TOKEN_EXPIRES_COOKIE_KEY}=${Date.now() + 60_000}; path=/`;
    document.cookie = `${AUTH_REFRESH_COOKIE_KEY}=refresh-vigente; path=/`;
    document.cookie = `${AUTH_REFRESH_EXPIRES_COOKIE_KEY}=${Date.now() + 60_000}; path=/`;

    vi.spyOn(auth, 'refrescarToken').mockReturnValue(of('token-refrescado'));
    const cerrarSpy = vi.spyOn(auth, 'cerrarSesionPorExpiracion').mockImplementation(() => {});

    const promesa = firstValueFrom(http.get(`${environment.SAUL3_API_URL}/usuario/permisos`));

    // Primer intento responde 401
    const req1 = httpMock.expectOne(`${environment.SAUL3_API_URL}/usuario/permisos`);
    expect(req1.request.headers.get('Authorization')).toBe('Bearer token-vigente');
    req1.flush({ message: 'Unauthenticated' }, { status: 401, statusText: 'Unauthorized' });

    // Reintento tras refresh también responde 401
    const req2 = httpMock.expectOne(`${environment.SAUL3_API_URL}/usuario/permisos`);
    expect(req2.request.headers.get('Authorization')).toBe('Bearer token-refrescado');
    req2.flush({ message: 'Unauthenticated' }, { status: 401, statusText: 'Unauthorized' });

    let errorCapturado: HttpErrorResponse | undefined;
    try {
      await promesa;
    } catch (err) {
      errorCapturado = err as HttpErrorResponse;
    }

    expect(errorCapturado?.status).toBe(401);
    expect(cerrarSpy).toHaveBeenCalledTimes(1);
  });

  it('cierra sesión si refrescarToken falla con error HTTP', async () => {
    document.cookie = `${AUTH_COOKIE_KEY}=true; path=/`;
    document.cookie = `${AUTH_TOKEN_COOKIE_KEY}=token-viejo; path=/`;
    document.cookie = `${AUTH_TOKEN_EXPIRES_COOKIE_KEY}=${Date.now() - 10_000}; path=/`;
    document.cookie = `${AUTH_REFRESH_COOKIE_KEY}=refresh-invalido; path=/`;
    document.cookie = `${AUTH_REFRESH_EXPIRES_COOKIE_KEY}=${Date.now() + 60_000}; path=/`;

    vi.spyOn(auth, 'refrescarToken').mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Unauthorized' })),
    );
    const cerrarSpy = vi.spyOn(auth, 'cerrarSesionPorExpiracion').mockImplementation(() => {});

    let errorCapturado: HttpErrorResponse | undefined;
    try {
      await firstValueFrom(http.get(`${environment.SAUL3_API_URL}/comparendo/identificacion/123/CC`));
    } catch (err) {
      errorCapturado = err as HttpErrorResponse;
    }

    expect(errorCapturado?.status).toBe(401);
    expect(cerrarSpy).toHaveBeenCalledTimes(1);
    expect(recaptchaV3.execute).not.toHaveBeenCalled();
  });
});
