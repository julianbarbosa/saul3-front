import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Notificacion } from './notificacion';

describe('Notificacion', () => {
  let fixture: ComponentFixture<Notificacion>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Notificacion],
    }).compileComponents();

    fixture = TestBed.createComponent(Notificacion);
    fixture.componentRef.setInput('titulo', 'Título notificación');
    fixture.componentRef.setInput('mensaje', 'Mensaje de notificación corto y conciso.');
    fixture.componentRef.setInput('tiempo', 'Hace unos segundos');
    fixture.detectChanges();
  });

  const tarjeta = (): HTMLElement => fixture.nativeElement.querySelector('.notificacion');
  const icono = (): HTMLElement => fixture.nativeElement.querySelector('.notificacion__icono');

  it('muestra la notificación informativa', () => {
    expect(tarjeta().textContent).toContain('Título notificación');
    expect(tarjeta().textContent).toContain('Mensaje de notificación corto y conciso.');
    expect(tarjeta().textContent).toContain('Hace unos segundos');
    expect(tarjeta().getAttribute('role')).toBe('alert');
    expect(icono().classList).toContain('bi-info-circle');
    expect(tarjeta().classList.contains('notificacion--exito')).toBe(false);
  });

  it('aplica el icono de éxito', () => {
    fixture.componentRef.setInput('tipo', 'exito');
    fixture.detectChanges();

    expect(tarjeta().classList).toContain('notificacion--exito');
    expect(icono().classList).toContain('bi-check-circle');
  });

  it('aplica el icono de error', () => {
    fixture.componentRef.setInput('tipo', 'error');
    fixture.detectChanges();

    expect(tarjeta().classList).toContain('notificacion--error');
    expect(icono().classList).toContain('bi-x-circle');
  });

  it('avisa al cerrar y se oculta cuando no está visible', () => {
    let cerrada = 0;
    fixture.componentInstance.cerrar.subscribe(() => cerrada++);

    const boton: HTMLButtonElement = fixture.nativeElement.querySelector('.notificacion__cerrar');
    expect(boton.getAttribute('aria-label')).toBe('Cerrar');
    boton.click();
    expect(cerrada).toBe(1);

    fixture.componentRef.setInput('visible', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.notificacion')).toBeNull();
  });

  it('oculta la X cuando no se puede cerrar', () => {
    fixture.componentRef.setInput('cerrable', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.notificacion__cerrar')).toBeNull();
  });

  it('se fija arriba a la derecha', () => {
    fixture.componentRef.setInput('fija', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.classList).toContain('notificacion-host--fija');
  });
});
