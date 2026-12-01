import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { PARAM_RETORNO } from '../constants/rutas';
import { AuthService } from '../services/auth.service';
import { rutaRetornoSegura } from '../utils/ruta-retorno.util';

/**
 * Solo para invitados (p. ej. login): con sesión vigente o recuperable redirige a la ruta de
 * retorno (si es interna) o al inicio.
 */
export const invitadoGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth
    .verificarSesion$()
    .pipe(
      map((hayAcceso) =>
        hayAcceso
          ? router.parseUrl(rutaRetornoSegura(route.queryParamMap.get(PARAM_RETORNO)))
          : true,
      ),
    );
};
