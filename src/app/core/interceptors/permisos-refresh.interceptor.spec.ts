import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { environment } from '../../../environments/environment';
import {
  AUTH_COOKIE_KEY,
  AUTH_TOKEN_COOKIE_KEY,
  AUTH_TOKEN_EXPIRES_COOKIE_KEY,
} from '../constants/auth-cookie-keys';
import { PermisosService } from '../services/permisos.service';
import { permisosRefreshInterceptor } from './permisos-refresh.interceptor';

const clearCookies = () => {
  for (const key of [AUTH_COOKIE_KEY, AUTH_TOKEN_COOKIE_KEY, AUTH_TOKEN_EXPIRES_COOKIE_KEY]) {
    document.cookie = `${key}=; Max-Age=0; path=/`;
  }
};

describe('permisosRefreshInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let permisos: PermisosService;

  beforeEach(() => {
    clearCookies();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([permisosRefreshInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    permisos = TestBed.inject(PermisosService);
  });

  afterEach(() => {
    httpMock.verify();
    clearCookies();
    vi.restoreAllMocks();
  });

  it('NO llama a refrescarPor403 cuando un ciudadano sin sesión recibe 403', async () => {
    const refrescarSpy = vi.spyOn(permisos, 'refrescarPor403').mockReturnValue(of(undefined));

    const promesa = firstValueFrom(http.get(`${environment.SAUL3_API_URL}/comparendo/identificacion/123/CC`));
    const req = httpMock.expectOne(`${environment.SAUL3_API_URL}/comparendo/identificacion/123/CC`);
    req.flush({ msg: 'reCAPTCHA inválido' }, { status: 403, statusText: 'Forbidden' });

    let errorCapturado: HttpErrorResponse | undefined;
    try {
      await promesa;
    } catch (err) {
      errorCapturado = err as HttpErrorResponse;
    }

    expect(errorCapturado?.status).toBe(403);
    expect(refrescarSpy).not.toHaveBeenCalled();
  });

  it('SÍ llama a refrescarPor403 cuando un funcionario autenticado recibe 403', async () => {
    document.cookie = `${AUTH_COOKIE_KEY}=true; path=/`;
    document.cookie = `${AUTH_TOKEN_COOKIE_KEY}=token-vigente; path=/`;
    document.cookie = `${AUTH_TOKEN_EXPIRES_COOKIE_KEY}=${Date.now() + 60_000}; path=/`;

    const refrescarSpy = vi.spyOn(permisos, 'refrescarPor403').mockReturnValue(of(undefined));

    const promesa = firstValueFrom(http.get(`${environment.SAUL3_API_URL}/control-sanciones/expediente/get`));
    const req = httpMock.expectOne(`${environment.SAUL3_API_URL}/control-sanciones/expediente/get`);
    req.flush({ message: 'No tiene permiso' }, { status: 403, statusText: 'Forbidden' });

    let errorCapturado: HttpErrorResponse | undefined;
    try {
      await promesa;
    } catch (err) {
      errorCapturado = err as HttpErrorResponse;
    }

    expect(errorCapturado?.status).toBe(403);
    expect(refrescarSpy).toHaveBeenCalledTimes(1);
  });
});
