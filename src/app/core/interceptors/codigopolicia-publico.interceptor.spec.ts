import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { environment } from '../../../environments/environment';
import {
  AUTH_COOKIE_KEY,
  AUTH_TOKEN_COOKIE_KEY,
  AUTH_TOKEN_EXPIRES_COOKIE_KEY,
} from '../constants/auth-cookie-keys';
import { RECAPTCHA_TOKEN_HEADER } from '../constants/recaptcha.constants';
import { RecaptchaV3Service } from '../services/recaptcha-v3.service';
import { authTokenInterceptor } from './auth-token.interceptor';
import { publicRecaptchaInterceptor } from './public-recaptcha.interceptor';

const URL_TIPOS = () => `${environment.SAUL3_API_URL}/tercero/tipodocidentificacionrnmc`;

const limpiarCookies = () => {
  for (const key of [AUTH_COOKIE_KEY, AUTH_TOKEN_COOKIE_KEY, AUTH_TOKEN_EXPIRES_COOKIE_KEY]) {
    document.cookie = `${key}=; Max-Age=0; path=/`;
  }
};

const iniciarSesionFuncionario = () => {
  document.cookie = `${AUTH_COOKIE_KEY}=true; path=/`;
  document.cookie = `${AUTH_TOKEN_COOKIE_KEY}=token-funcionario; path=/`;
  document.cookie = `${AUTH_TOKEN_EXPIRES_COOKIE_KEY}=${Date.now() + 60_000}; path=/`;
};

describe('/codigopolicia siempre envía reCAPTCHA (con o sin sesión)', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let recaptcha: { execute: ReturnType<typeof vi.fn> };
  const recaptchaOriginal = environment.RECAPTCHA_ENABLED;
  const rutaOriginal = location.pathname + location.search;

  beforeEach(() => {
    limpiarCookies();
    environment.RECAPTCHA_ENABLED = true;
    recaptcha = { execute: vi.fn().mockResolvedValue('captcha-fresco') };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authTokenInterceptor, publicRecaptchaInterceptor])),
        provideHttpClientTesting(),
        { provide: RecaptchaV3Service, useValue: recaptcha },
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    limpiarCookies();
    environment.RECAPTCHA_ENABLED = recaptchaOriginal;
    history.pushState({}, '', rutaOriginal);
  });

  it('en /qa/codigopolicia con sesión de funcionario: envía X-Recaptcha-Token y NO Authorization', async () => {
    history.pushState({}, '', '/qa/codigopolicia');
    iniciarSesionFuncionario();

    const promesa = firstValueFrom(http.get(URL_TIPOS()));
    const req = await vi.waitFor(() => {
      const r = httpMock.match(URL_TIPOS());
      expect(r.length).toBe(1);
      return r[0];
    });

    expect(req.request.headers.get(RECAPTCHA_TOKEN_HEADER)).toBe('captcha-fresco');
    expect(req.request.headers.has('Authorization')).toBe(false);

    req.flush({ ok: true });
    await promesa;
  });

  it('en /qa/codigopolicia/lista-comparendos sin sesión: envía X-Recaptcha-Token', async () => {
    history.pushState({}, '', '/qa/codigopolicia/lista-comparendos');

    const promesa = firstValueFrom(http.get(URL_TIPOS()));
    const req = await vi.waitFor(() => {
      const r = httpMock.match(URL_TIPOS());
      expect(r.length).toBe(1);
      return r[0];
    });

    expect(req.request.headers.get(RECAPTCHA_TOKEN_HEADER)).toBe('captcha-fresco');
    expect(req.request.headers.has('Authorization')).toBe(false);

    req.flush({ ok: true });
    await promesa;
  });

  it('fuera de /codigopolicia con sesión: sigue enviando Bearer y NO ejecuta reCAPTCHA', async () => {
    history.pushState({}, '', '/qa/control-sanciones');
    iniciarSesionFuncionario();

    const promesa = firstValueFrom(http.get(URL_TIPOS()));
    const req = httpMock.expectOne(URL_TIPOS());

    expect(req.request.headers.get('Authorization')).toBe('Bearer token-funcionario');
    expect(req.request.headers.has(RECAPTCHA_TOKEN_HEADER)).toBe(false);
    expect(recaptcha.execute).not.toHaveBeenCalled();

    req.flush({ ok: true });
    await promesa;
  });
});
