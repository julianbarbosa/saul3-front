import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Subject } from 'rxjs';

import { AuthService } from '../services/auth.service';
import { Header } from './header';

describe('Header', () => {
  let fixture: ComponentFixture<Header>;
  let component: Header;

  const sesionActiva = signal(false);
  const authFalso = {
    sesionActiva: sesionActiva.asReadonly(),
    cerrarSesion$: vi.fn(),
  };

  const botonCerrar = (): HTMLButtonElement | null => fixture.nativeElement.querySelector('button');

  beforeEach(async () => {
    sesionActiva.set(false);
    authFalso.cerrarSesion$.mockReset();

    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [{ provide: AuthService, useValue: authFalso }],
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('oculta "Cerrar sesión" cuando no hay sesión', () => {
    expect(botonCerrar()).toBeNull();
  });

  it('muestra "Cerrar sesión" cuando hay sesión', async () => {
    sesionActiva.set(true);
    await fixture.whenStable();

    expect(botonCerrar()?.textContent).toContain('Cerrar sesión');
  });

  it('bloquea el doble clic y muestra "Cerrando sesión…" hasta terminar', async () => {
    const cierre = new Subject<void>();
    authFalso.cerrarSesion$.mockReturnValue(cierre);
    sesionActiva.set(true);
    await fixture.whenStable();

    botonCerrar()!.click();
    component.cerrarSesion();
    await fixture.whenStable();

    expect(authFalso.cerrarSesion$).toHaveBeenCalledTimes(1);
    expect(botonCerrar()?.disabled).toBe(true);
    expect(botonCerrar()?.textContent).toContain('Cerrando sesión…');

    cierre.next();
    cierre.complete();
    await fixture.whenStable();

    expect(component.cerrandoSesion()).toBe(false);
  });
});
