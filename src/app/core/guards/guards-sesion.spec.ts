import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { Observable, firstValueFrom, of } from 'rxjs';

import { AuthService } from '../services/auth.service';
import { authGuard } from './auth.guard';
import { invitadoGuard } from './invitado.guard';

describe('Guards de sesión', () => {
  const authFalso = { verificarSesion$: vi.fn<() => Observable<boolean>>() };

  const ejecutar = (
    guard: typeof authGuard,
    url = '/',
    queryParams: Record<string, string> = {},
  ): Promise<unknown> =>
    firstValueFrom(
      TestBed.runInInjectionContext(() =>
        guard(
          { queryParamMap: convertToParamMap(queryParams) } as ActivatedRouteSnapshot,
          { url } as RouterStateSnapshot,
        ),
      ) as Observable<unknown>,
    );

  beforeEach(() => {
    authFalso.verificarSesion$.mockReset();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: authFalso }],
    });
  });

  describe('authGuard', () => {
    it('permite el acceso con sesión', async () => {
      authFalso.verificarSesion$.mockReturnValue(of(true));

      expect(await ejecutar(authGuard, '/control-sanciones')).toBe(true);
    });

    it('sin sesión redirige al login conservando returnUrl', async () => {
      authFalso.verificarSesion$.mockReturnValue(of(false));

      const destino = (await ejecutar(authGuard, '/control-sanciones?x=1')) as UrlTree;

      expect(TestBed.inject(Router).serializeUrl(destino)).toBe(
        '/?returnUrl=%2Fcontrol-sanciones%3Fx%3D1',
      );
    });
  });

  describe('invitadoGuard', () => {
    it('permite el acceso sin sesión', async () => {
      authFalso.verificarSesion$.mockReturnValue(of(false));

      expect(await ejecutar(invitadoGuard)).toBe(true);
    });

    it('con sesión redirige al inicio', async () => {
      authFalso.verificarSesion$.mockReturnValue(of(true));

      const destino = (await ejecutar(invitadoGuard)) as UrlTree;

      expect(TestBed.inject(Router).serializeUrl(destino)).toBe('/main');
    });

    it('con sesión y returnUrl interno redirige a esa ruta', async () => {
      authFalso.verificarSesion$.mockReturnValue(of(true));

      const destino = (await ejecutar(invitadoGuard, '/', {
        returnUrl: '/control-sanciones',
      })) as UrlTree;

      expect(TestBed.inject(Router).serializeUrl(destino)).toBe('/control-sanciones');
    });

    it('con sesión ignora un returnUrl externo', async () => {
      authFalso.verificarSesion$.mockReturnValue(of(true));

      const destino = (await ejecutar(invitadoGuard, '/', {
        returnUrl: '//sitio-malicioso.com',
      })) as UrlTree;

      expect(TestBed.inject(Router).serializeUrl(destino)).toBe('/main');
    });
  });
});
