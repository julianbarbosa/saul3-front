import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Etiqueta } from './etiqueta';

describe('Etiqueta', () => {
  let fixture: ComponentFixture<Etiqueta>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Etiqueta],
    }).compileComponents();

    fixture = TestBed.createComponent(Etiqueta);
    fixture.componentRef.setInput('texto', 'Etiqueta de estado');
    await fixture.whenStable();
  });

  const span = (): HTMLSpanElement => fixture.nativeElement.querySelector('.etiqueta-govco')!;

  it('should create', () => {
    expect(span()).not.toBeNull();
    expect(span().textContent?.trim()).toBe('Etiqueta de estado');
  });

  it('aplica la variante informativa por defecto', () => {
    expect(span().classList.contains('completado')).toBe(false);
    expect(span().classList.contains('error')).toBe(false);
    expect(span().classList.contains('pendiente')).toBe(false);
  });

  it('aplica la clase de variante', async () => {
    fixture.componentRef.setInput('variante', 'completado');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(span().classList.contains('completado')).toBe(true);

    fixture.componentRef.setInput('variante', 'error');
    fixture.detectChanges();
    expect(span().classList.contains('error')).toBe(true);

    fixture.componentRef.setInput('variante', 'pendiente');
    fixture.detectChanges();
    expect(span().classList.contains('pendiente')).toBe(true);
  });
});