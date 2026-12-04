import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { PERMISOS_API_PATH } from '../constants/permisos.constants';
import { RECAPTCHA_TOKEN_HEADER } from '../constants/recaptcha.constants';
import { AuthService } from '../services/auth.service';
import { RecaptchaV3Service } from '../services/recaptcha-v3.service';

const RUTAS_EXCLUIDAS_RECAPTCHA = [
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  PERMISOS_API_PATH,
] as const;

const esPeticionSaul3Publica = (url: string): boolean => {
  if (!url.startsWith(environment.SAUL3_API_URL)) {
    return false;
  }
  return !RUTAS_EXCLUIDAS_RECAPTCHA.some((fragment) => url.includes(fragment));
};

/**
 * Sin sesión de funcionario SAUL3: genera un token reCAPTCHA v3 fresco (un solo uso)
 * y lo adjunta en X-Recaptcha-Token.
 *
 * Reglas de seguridad (autenticación dual):
 * - Si la petición ya lleva Authorization o existe sesión de funcionario iniciada,
 *   NUNCA se ejecuta reCAPTCHA ni se adjunta X-Recaptcha-Token.
 * - Nunca se persiste ni reutiliza un token reCAPTCHA v3 anterior (son de un solo uso).
 * - Si RECAPTCHA_ENABLED está activo y falla la obtención del token, falla cerrado (403).
 */
export const publicRecaptchaInterceptor: HttpInterceptorFn = (req, next) => {
  if (
    !esPeticionSaul3Publica(req.url) ||
    req.headers.has('Authorization') ||
    req.headers.has(RECAPTCHA_TOKEN_HEADER)
  ) {
    return next(req);
  }

  const auth = inject(AuthService);
  if (auth.tieneSesionIniciada() || auth.isAuthenticated()) {
    return next(req);
  }

  if (!environment.RECAPTCHA_ENABLED) {
    return next(req);
  }

  const v3 = inject(RecaptchaV3Service);

  return from(v3.execute(environment.RECAPTCHA_ACTION)).pipe(
    switchMap((token) => {
      const tokenLimpio = token?.trim();
      if (!tokenLimpio) {
        return throwError(
          () =>
            new HttpErrorResponse({
              status: 403,
              statusText: 'reCAPTCHA requerido',
              url: req.url,
              error: {
                success: false,
                msg: 'No fue posible obtener un token reCAPTCHA válido.',
              },
            }),
        );
      }

      return next(
        req.clone({
          setHeaders: { [RECAPTCHA_TOKEN_HEADER]: tokenLimpio },
        }),
      );
    }),
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse) {
        return throwError(() => err);
      }

      console.error('No se pudo obtener token reCAPTCHA:', err);
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 403,
            statusText: 'reCAPTCHA no disponible',
            url: req.url,
            error: {
              success: false,
              msg: 'No fue posible validar reCAPTCHA.',
            },
          }),
      );
    }),
  );
};
