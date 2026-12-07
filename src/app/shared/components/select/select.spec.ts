import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Select } from './select';

describe('Select', () => {
  let component: Select;
  let fixture: ComponentFixture<Select>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Select],
    }).compileComponents();

    fixture = TestBed.createComponent(Select);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('estados KIT UI SAUL3', () => {
    const raiz = (): HTMLElement => fixture.nativeElement;
    const disparador = (): HTMLButtonElement => raiz().querySelector('.campo__disparador')!;
    const selectNativo = (): HTMLSelectElement => raiz().querySelector('select.campo__nativo-oculto')!;
    const error = (): HTMLElement | null => raiz().querySelector('.campo__mensaje-error');
    const pintar = async (): Promise<void> => {
      fixture.detectChanges();
      await fixture.whenStable();
    };

    beforeEach(async () => {
      fixture.componentRef.setInput('label', 'Nombre');
      fixture.componentRef.setInput('id', 'nombre');
      fixture.componentRef.setInput('options', ['Opcion 1', 'Opcion 2']);
      fixture.componentRef.setInput('required', true);
      await pintar();
    });

    it('muestra el asterisco y aria-required, sin error antes de tocar el campo', () => {
      expect(raiz().querySelector('.campo__requerido')).not.toBeNull();
      expect(disparador().getAttribute('aria-required')).toBe('true');
      expect(error()).toBeNull();
    });

    it('error al salir vacío y éxito al diligenciar', async () => {
      disparador().dispatchEvent(new Event('blur'));
      await pintar();
      expect(error()?.textContent?.trim()).toBe('Campo requerido*');
      expect(disparador().getAttribute('aria-invalid')).toBe('true');
      expect(disparador().getAttribute('aria-describedby')).toBe('nombre-error');

      selectNativo().value = 'Opcion 1';
      selectNativo().dispatchEvent(new Event('change'));
      await pintar();
      expect(error()).toBeNull();
      expect(raiz().querySelector('.campo--exito')).not.toBeNull();
    });

    it('validar fuerza el error sin tocar el campo', async () => {
      fixture.componentRef.setInput('validar', true);
      await pintar();
      expect(error()).not.toBeNull();
    });

    it('no valida campos de solo lectura', async () => {
      fixture.componentRef.setInput('readOnly', true);
      fixture.componentRef.setInput('validar', true);
      await pintar();
      expect(error()).toBeNull();
    });
  });
});
