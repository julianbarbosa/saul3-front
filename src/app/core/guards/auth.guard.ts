import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { PARAM_RETORNO, RUTA_LOGIN } from '../constants/rutas';
import { AuthService } from '../services/auth.service';

/**
 * Protege rutas privadas; conserva la URL pedida para volver tras iniciar sesión.
 * Si el access venció pero el refresh sigue vigente, renueva la sesión en vez de expulsar.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth
    .verificarSesion$()
    .pipe(
      map((hayAcceso) =>
        hayAcceso
          ? true
          : router.createUrlTree([RUTA_LOGIN], { queryParams: { [PARAM_RETORNO]: state.url } }),
      ),
    );
};
