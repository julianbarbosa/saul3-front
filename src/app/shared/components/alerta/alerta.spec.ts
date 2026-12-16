import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Alerta } from './alerta';

describe('Alerta', () => {
  let fixture: ComponentFixture<Alerta>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Alerta],
    }).compileComponents();

    fixture = TestBed.createComponent(Alerta);
    fixture.componentRef.setInput('mensaje', 'No se encontraron solicitudes.');
    fixture.detectChanges();
  });

  const alerta = (): HTMLElement => fixture.nativeElement.querySelector('.alerta-govco');
  const icono = (): HTMLElement => fixture.nativeElement.querySelector('.alerta-govco__icono');

  it('muestra el mensaje como información por defecto', () => {
    expect(alerta().textContent?.trim()).toBe('No se encontraron solicitudes.');
    expect(alerta().getAttribute('role')).toBe('status');
    expect(icono().classList).toContain('bi-info-circle');
  });

  it('aplica el color y el icono de éxito', () => {
    fixture.componentRef.setInput('tipo', 'exito');
    fixture.detectChanges();

    expect(alerta().classList).toContain('alerta-govco--exito');
    expect(icono().classList).toContain('bi-check-circle');
    expect(alerta().getAttribute('role')).toBe('status');
  });

  it('el error se anuncia de inmediato a los lectores de pantalla', () => {
    fixture.componentRef.setInput('tipo', 'error');
    fixture.detectChanges();

    expect(alerta().classList).toContain('alerta-govco--error');
    expect(icono().classList).toContain('bi-x-circle');
    expect(alerta().getAttribute('role')).toBe('alert');
  });

  it('avisa al cerrar y se puede mostrar sin la X', () => {
    let cerrada = 0;
    fixture.componentInstance.cerrar.subscribe(() => cerrada++);

    const boton: HTMLButtonElement = fixture.nativeElement.querySelector('.alerta-govco__cerrar');
    expect(boton.getAttribute('aria-label')).toBe('Cerrar alerta');
    boton.click();
    expect(cerrada).toBe(1);

    fixture.componentRef.setInput('cerrable', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alerta-govco__cerrar')).toBeNull();
  });
});
