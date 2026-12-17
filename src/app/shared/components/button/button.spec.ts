import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Button } from './button';

describe('Button', () => {
  let component: Button;
  let fixture: ComponentFixture<Button>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Button],
    }).compileComponents();

    fixture = TestBed.createComponent(Button);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('muestra un botón compacto con icono y texto accesible', () => {
    fixture.componentRef.setInput('label', 'Agregar asistente');
    fixture.componentRef.setInput('icono', 'person-plus');
    fixture.componentRef.setInput('title', 'Agregar asistente');
    fixture.componentRef.setInput('soloIcono', true);
    fixture.componentRef.setInput('compacto', true);
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

    expect(boton.title).toBe('Agregar asistente');
    expect(boton.getAttribute('aria-label')).toBe('Agregar asistente');
    expect(boton.querySelector('i.bi-person-plus')).not.toBeNull();
    expect(boton.querySelector('.visually-hidden')?.textContent?.trim()).toBe('Agregar asistente');
    expect(boton.classList).toContain('ssj-boton--solo-icono');
    expect(boton.classList).toContain('ssj-boton--pequeno');
  });

  it('muestra un botón enlace', () => {
    fixture.componentRef.setInput('label', 'Ingresar la dirección manualmente');
    fixture.componentRef.setInput('enlace', true);
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(boton.classList).toContain('ssj-boton--enlace');
    expect(boton.textContent).toContain('Ingresar la dirección manualmente');
  });
});
