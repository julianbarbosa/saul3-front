import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Buscador } from './buscador';

describe('Buscador', () => {
  let fixture: ComponentFixture<Buscador>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Buscador],
    }).compileComponents();

    fixture = TestBed.createComponent(Buscador);
    fixture.componentRef.setInput('sugerencias', [
      { destacado: 'Componente 1' },
      { destacado: 'Componente 2' },
    ]);
    await fixture.whenStable();
  });

  const input = (): HTMLInputElement =>
    fixture.nativeElement.querySelector('.input-search-govco')!;

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('activa la barra y muestra sugerencias al escribir', async () => {
    input().value = 'comp';
    input().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.bar-search-govco.active')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.container-options-search-govco')).not.toBeNull();
  });

  it('limpia el valor y emite limpiar', async () => {
    const limpiarSpy = vi.fn();
    fixture.componentInstance.limpiar.subscribe(limpiarSpy);

    input().value = 'test';
    input().dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const botonLimpiar = fixture.nativeElement.querySelector(
      '.icon-close-search-govco',
    ) as HTMLButtonElement;
    botonLimpiar.click();

    expect(input().value).toBe('');
    expect(limpiarSpy).toHaveBeenCalled();
  });
});