import { AfterViewInit, Component, ElementRef, OnDestroy, inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { BarraGovCo } from './barra-gov-co/barra-gov-co';
import { BloqueLogo } from './bloque-logo/bloque-logo';

@Component({
  selector: 'app-header',
  imports: [BarraGovCo, BloqueLogo],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header implements AfterViewInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly host = inject(ElementRef<HTMLElement>);
  private observador: ResizeObserver | null = null;

  ngAfterViewInit(): void {
    this.publicarAlto();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    this.observador = new ResizeObserver(() => this.publicarAlto());
    this.observador.observe(this.host.nativeElement);
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
    document.documentElement.style.removeProperty('--ssj-header-alto');
  }

  nombreUsuario(): string {
    return this.auth.obtenerUsuario()?.nombre?.trim() ?? '';
  }

  logout(): void {
    this.auth.cerrarSesion();
  }

  /** Alto real del encabezado, para que otros bloques fijos no queden debajo. */
  private publicarAlto(): void {
    const alto = this.host.nativeElement.offsetHeight;
    document.documentElement.style.setProperty('--ssj-header-alto', `${alto}px`);
  }
}
