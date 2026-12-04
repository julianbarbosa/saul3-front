import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  AUTH_TOKEN_TYPE_COOKIE_KEY,
  MARGEN_RENOVACION_ACCESS_SEG,
} from '../constants/auth-cookie-keys';
import { AuthService } from '../services/auth.service';
import { getAuthCookie } from '../utils/auth-cookie.util';

const conToken = (req: HttpRequest<unknown>, token: string): HttpRequest<unknown> => {
  const tokenLimpio = token.trim();
  const tipo = (getAuthCookie(AUTH_TOKEN_TYPE_COOKIE_KEY) ?? 'Bearer').trim() || 'Bearer';
  return req.clone({
    setHeaders: {
      Authorization: `${tipo} ${tokenLimpio}`,
    },
  });
};

/**
 * Adjunta el access token a las peticiones Saul3.
 *
 * Flujo:
 *  1. ¿Token vigente? Sí  -> request con token (si responde 401, intenta refresh).
 *  2. ¿Token expirado o ausente con sesión iniciada? Sí -> refresh -> request con el nuevo token.
 *  3. Si el refresh falla (o llega un 401 incluso tras refrescar) -> se cierra la sesión local
 *     sin degradar a flujo ciudadano.
 */
export const authTokenInterceptor: HttpInterceptorFn = (req, next) => {
  const esApiSaul3 = req.url.startsWith(environment.SAUL3_API_URL);
  const esLogin = req.url.includes('/auth/login');
  const esRefresh = req.url.includes('/auth/refresh');

  if (!esApiSaul3 || esLogin || esRefresh || req.headers.has('Authorization')) {
    return next(req);
  }

  const auth = inject(AuthService);
  const token = auth.obtenerToken()?.trim() || null;

  const cerrarPorExpiracion = (error: unknown) => {
    auth.cerrarSesionPorExpiracion();
    return throwError(() => error);
  };

  /** Refresca (una sola llamada compartida) y reintenta la petición con el token nuevo. */
  const refrescarYReintentar = () => {
    if (!auth.obtenerRefreshToken()?.trim() || auth.refreshTokenExpirado()) {
      return cerrarPorExpiracion(
        new HttpErrorResponse({ status: 401, statusText: 'Sesión expirada' }),
      );
    }

    return auth.refrescarToken().pipe(
      catchError((error: unknown) => cerrarPorExpiracion(error)),
      switchMap((nuevoToken) => {
        const nuevoLimpio = nuevoToken?.trim();
        if (!nuevoLimpio) {
          return cerrarPorExpiracion(
            new HttpErrorResponse({ status: 401, statusText: 'Sesión expirada' }),
          );
        }

        return next(conToken(req, nuevoLimpio)).pipe(
          catchError((error: unknown) => {
            if (error instanceof HttpErrorResponse && error.status === 401) {
              return cerrarPorExpiracion(error);
            }
            return throwError(() => error);
          }),
        );
      }),
    );
  };

  if (!token) {
    if (auth.tieneSesionIniciada()) {
      return refrescarYReintentar();
    }
    return next(req);
  }

  // Token expirado -> refresh antes de enviar la petición.
  if (auth.tokenExpirado(MARGEN_RENOVACION_ACCESS_SEG)) {
    return refrescarYReintentar();
  }

  // Token vigente -> request con token. Si aun así el servidor responde 401, se intenta refrescar.
  return next(conToken(req, token)).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        return refrescarYReintentar();
      }
      return throwError(() => error);
    }),
  );
};