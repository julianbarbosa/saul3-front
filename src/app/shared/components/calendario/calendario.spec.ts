import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Calendario } from './calendario';

describe('Calendario', () => {
  let component: Calendario;
  let fixture: ComponentFixture<Calendario>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Calendario],
    }).compileComponents();

    fixture = TestBed.createComponent(Calendario);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('label', 'Fecha');
    fixture.componentRef.setInput('id', 'fecha');
    await fixture.whenStable();
  });

  const raiz = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const input = (): HTMLInputElement => raiz().querySelector('input')!;
  const pintar = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
  };

  it('se crea con el formato dd/mm/aaaa', async () => {
    await pintar();
    expect(component).toBeTruthy();
    expect(input().placeholder).toBe('dd/mm/aaaa');
    expect(raiz().querySelector('.calendario__icono')).not.toBeNull();
  });

  it('abre el calendario y escribe el día elegido', async () => {
    await pintar();
    const emitidos: string[] = [];
    component.valueChange.subscribe((valor) => emitidos.push(valor));

    input().click();
    await pintar();

    const dia = Array.from(raiz().querySelectorAll('button.date-button')).find(
      (boton) => boton.textContent?.trim() === '15' && !boton.classList.contains('disabled'),
    ) as HTMLButtonElement;

    dia.click();
    await pintar();

    expect(input().value).toMatch(/^15\/\d{2}\/\d{4}$/);
    expect(emitidos.at(-1)).toBe(input().value);
    expect(raiz().querySelector('.dropdown-options-govco')).toBeNull();
  });

  it('deshabilita los días anteriores al mínimo', async () => {
    fixture.componentRef.setInput('min', '2026-12-10');
    fixture.componentRef.setInput('max', '2026-12-31');
    await pintar();

    input().click();
    await pintar();

    const boton = (numero: string): HTMLButtonElement =>
      Array.from(raiz().querySelectorAll('button.date-button')).find(
        (candidato) => candidato.textContent?.trim() === numero,
      ) as HTMLButtonElement;

    expect(boton('9').classList.contains('disabled')).toBe(true);
    expect(boton('10').classList.contains('disabled')).toBe(false);

    boton('9').click();
    await pintar();
    expect(input().value).toBe('');
  });

  it('no abre si el campo está deshabilitado', async () => {
    fixture.componentRef.setInput('disabled', true);
    await pintar();

    input().click();
    await pintar();

    expect(raiz().querySelector('.dropdown-options-govco')).toBeNull();
  });

  it('muestra el error de obligatorio al salir vacío', async () => {
    fixture.componentRef.setInput('required', true);
    await pintar();

    expect(raiz().querySelector('[aria-required="true"]')).not.toBeNull();
    expect(raiz().querySelector('.alert-desplegable-govco')).toBeNull();

    input().dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(raiz().querySelector('.alert-desplegable-govco')?.textContent?.trim()).toBe('Campo requerido*');
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(input().getAttribute('aria-describedby')).toBe('fecha-error');
  });
});
