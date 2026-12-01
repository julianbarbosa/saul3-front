import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import {
  AUTH_COOKIE_KEY,
  AUTH_REFRESH_COOKIE_KEY,
  AUTH_REFRESH_EXPIRES_COOKIE_KEY,
  AUTH_TOKEN_COOKIE_KEY,
  AUTH_TOKEN_EXPIRES_COOKIE_KEY,
} from '../constants/auth-cookie-keys';
import {
  MENSAJE_ACCESO_DENEGADO,
  MENSAJE_CREDENCIALES_INVALIDAS,
  MENSAJE_DEMASIADOS_INTENTOS,
  MENSAJE_ERROR_INICIO_SESION,
  MENSAJE_SIN_CONEXION,
} from '../constants/mensajes-auth';
import { LoginResult } from '../interfaces/auth.interface';
import { deleteAuthCookie, setAuthCookie } from '../utils/auth-cookie.util';
import { AuthService } from './auth.service';
import { PermisosService } from './permisos.service';

const COOKIES = [
  AUTH_COOKIE_KEY,
  AUTH_REFRESH_COOKIE_KEY,
  AUTH_REFRESH_EXPIRES_COOKIE_KEY,
  AUTH_TOKEN_COOKIE_KEY,
  AUTH_TOKEN_EXPIRES_COOKIE_KEY,
];

describe('AuthService', () => {
  const permisosFalso = { cargar: () => ({ subscribe: () => undefined }), limpiar: vi.fn() };

  function crear(): { auth: AuthService; http: HttpTestingController; router: Router } {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PermisosService, useValue: permisosFalso },
      ],
    });
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    return { auth: TestBed.inject(AuthService), http: TestBed.inject(HttpTestingController), router };
  }

  beforeEach(() => {
    COOKIES.forEach(deleteAuthCookie);
    sessionStorage.clear();
  });

  afterEach(() => COOKIES.forEach(deleteAuthCookie));

  describe('sesionActiva', () => {
    it('es false sin cookies de sesión', () => {
      expect(crear().auth.sesionActiva()).toBe(false);
    });

    it('es true si el access venció pero el refresh sigue vigente', () => {
      setAuthCookie(AUTH_COOKIE_KEY, 'true');
      setAuthCookie(AUTH_REFRESH_COOKIE_KEY, 'refresh');
      setAuthCookie(AUTH_REFRESH_EXPIRES_COOKIE_KEY, String(Date.now() + 60_000));

      expect(crear().auth.sesionActiva()).toBe(true);
    });

    it('es false si el refresh ya venció', () => {
      setAuthCookie(AUTH_COOKIE_KEY, 'true');
      setAuthCookie(AUTH_REFRESH_COOKIE_KEY, 'refresh');
      setAuthCookie(AUTH_REFRESH_EXPIRES_COOKIE_KEY, String(Date.now() - 1_000));

      expect(crear().auth.sesionActiva()).toBe(false);
    });
  });

  describe('verificarSesion$', () => {
    const respuestaRefresh = {
      success: true,
      data: {
        token: 'nuevo-access',
        refresh_token: 'nuevo-refresh',
        token_type: 'Bearer',
        token_expires_in: 60,
        refresh_token_expires_in: 600,
      },
    };

    function sesionConAccessVencido(): void {
      setAuthCookie(AUTH_COOKIE_KEY, 'true');
      setAuthCookie(AUTH_TOKEN_COOKIE_KEY, 'access');
      setAuthCookie(AUTH_TOKEN_EXPIRES_COOKIE_KEY, String(Date.now() - 1_000));
      setAuthCookie(AUTH_REFRESH_COOKIE_KEY, 'refresh');
      setAuthCookie(AUTH_REFRESH_EXPIRES_COOKIE_KEY, String(Date.now() + 60_000));
    }

    it('con access vigente responde true sin llamar al servidor', async () => {
      setAuthCookie(AUTH_COOKIE_KEY, 'true');
      setAuthCookie(AUTH_TOKEN_COOKIE_KEY, 'access');
      setAuthCookie(AUTH_TOKEN_EXPIRES_COOKIE_KEY, String(Date.now() + 60_000));
      const { auth, http } = crear();

      expect(await firstValueFrom(auth.verificarSesion$())).toBe(true);
      http.verify();
    });

    it('con access vencido y refresh vigente renueva y mantiene la sesión', async () => {
      sesionConAccessVencido();
      const { auth, http } = crear();

      const resultado = firstValueFrom(auth.verificarSesion$());
      http.expectOne((r) => r.url.endsWith('/auth/refresh')).flush(respuestaRefresh);

      expect(await resultado).toBe(true);
      expect(auth.sesionActiva()).toBe(true);
    });

    it('si el refresh falla responde false y apaga sesionActiva', async () => {
      sesionConAccessVencido();
      const { auth, http } = crear();

      const resultado = firstValueFrom(auth.verificarSesion$());
      http
        .expectOne((r) => r.url.endsWith('/auth/refresh'))
        .flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(await resultado).toBe(false);
      expect(auth.sesionActiva()).toBe(false);
    });

    it('si el refresh falla por red responde false pero conserva la sesión', async () => {
      sesionConAccessVencido();
      const { auth, http } = crear();

      const resultado = firstValueFrom(auth.verificarSesion$());
      http
        .expectOne((r) => r.url.endsWith('/auth/refresh'))
        .flush(null, { status: 0, statusText: 'Unknown Error' });

      expect(await resultado).toBe(false);
      expect(auth.sesionActiva()).toBe(true);
    });

    it('con cookies residuales y refresh vencido responde false y limpia el estado', async () => {
      setAuthCookie(AUTH_COOKIE_KEY, 'true');
      setAuthCookie(AUTH_REFRESH_COOKIE_KEY, 'refresh');
      setAuthCookie(AUTH_REFRESH_EXPIRES_COOKIE_KEY, String(Date.now() - 1_000));
      const { auth } = crear();

      expect(await firstValueFrom(auth.verificarSesion$())).toBe(false);
      expect(auth.sesionActiva()).toBe(false);
    });
  });

  describe('login', () => {
    function intentar(estado: number, cuerpo: object | null): LoginResult {
      const { auth, http } = crear();
      let resultado!: LoginResult;
      auth.login('usuario', 'clave').subscribe((r) => (resultado = r));
      http.expectOne((r) => r.url.endsWith('/auth/login')).flush(cuerpo, { status: estado, statusText: 'x' });
      return resultado;
    }

    it.each([
      [401, { message: '' }, 'credenciales', MENSAJE_CREDENCIALES_INVALIDAS],
      [401, { message: 'Cuenta bloqueada.' }, 'credenciales', 'Cuenta bloqueada.'],
      [422, {}, 'credenciales', MENSAJE_CREDENCIALES_INVALIDAS],
      [422, { message: 'The usuario field is required.' }, 'credenciales', MENSAJE_CREDENCIALES_INVALIDAS],
      [403, { message: 'Usuario inactivo.' }, 'acceso-denegado', 'Usuario inactivo.'],
      [403, {}, 'acceso-denegado', MENSAJE_ACCESO_DENEGADO],
      [429, {}, 'demasiados-intentos', MENSAJE_DEMASIADOS_INTENTOS],
      [500, { message: 'Server Error' }, 'error-servidor', MENSAJE_ERROR_INICIO_SESION],
      [0, null, 'sin-conexion', MENSAJE_SIN_CONEXION],
    ])('estado %s se traduce a motivo y mensaje en español', (estado, cuerpo, motivo, esperado) => {
      const resultado = intentar(estado, cuerpo);

      expect(resultado.success).toBe(false);
      expect(resultado.motivo).toBe(motivo);
      expect(resultado.message).toBe(esperado);
    });

    it('con success=false y mensaje vacío usa el mensaje de credenciales', () => {
      const resultado = intentar(200, { success: false, message: '', data: null });

      expect(resultado.motivo).toBe('credenciales');
      expect(resultado.message).toBe(MENSAJE_CREDENCIALES_INVALIDAS);
    });

    it('un error que no es HTTP se propaga y no se disfraza de credenciales', () => {
      const { auth, http } = crear();
      vi.spyOn(auth as unknown as { establecerSesion: () => void }, 'establecerSesion').mockImplementation(() => {
        throw new Error('fallo al guardar la sesión');
      });
      let error: unknown;
      auth.login('usuario', 'clave').subscribe({ error: (e: unknown) => (error = e) });

      http
        .expectOne((r) => r.url.endsWith('/auth/login'))
        .flush({
          success: true,
          message: 'ok',
          data: { id: 1, username: 'u', nombre: 'n', email: 'e', roles: [] },
        });

      expect(error).toBeInstanceOf(Error);
    });
  });

  describe('cerrarSesionPorExpiracion', () => {
    it('conserva la URL actual como returnUrl', () => {
      const { auth, router } = crear();
      vi.spyOn(router, 'url', 'get').mockReturnValue('/control-sanciones?x=1');

      auth.cerrarSesionPorExpiracion();

      expect(router.navigate).toHaveBeenCalledWith(['/'], {
        queryParams: { returnUrl: '/control-sanciones?x=1' },
      });
    });

    it('no agrega returnUrl si ya está en el login', () => {
      const { auth, router } = crear();
      vi.spyOn(router, 'url', 'get').mockReturnValue('/?returnUrl=%2Fmain');

      auth.cerrarSesionPorExpiracion();

      expect(router.navigate).toHaveBeenCalledWith(['/'], { queryParams: undefined });
    });
  });
});
