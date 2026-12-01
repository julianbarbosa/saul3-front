import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { BarraGovCo } from './barra-gov-co/barra-gov-co';
import { BloqueLogo } from './bloque-logo/bloque-logo';

@Component({
  selector: 'app-header',
  imports: [BarraGovCo, BloqueLogo],
  templateUrl: './header.html',
  styleUrl: './header.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Header {
  private readonly auth = inject(AuthService);

  readonly sesionActiva = this.auth.sesionActiva;
  readonly cerrandoSesion = signal(false);

  cerrarSesion(): void {
    if (this.cerrandoSesion()) {
      return;
    }

    this.cerrandoSesion.set(true);
    // Sin `takeUntilDestroyed`: si el header se destruye al navegar, la petición debe terminar
    // y limpiar la sesión local igualmente. El observable HTTP completa solo.
    this.auth
      .cerrarSesion$()
      .pipe(finalize(() => this.cerrandoSesion.set(false)))
      .subscribe();
  }
}
