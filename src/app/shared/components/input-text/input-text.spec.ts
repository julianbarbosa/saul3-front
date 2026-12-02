import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InputText } from './input-text';

describe('InputText', () => {
  let component: InputText;
  let fixture: ComponentFixture<InputText>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InputText],
    }).compileComponents();

    fixture = TestBed.createComponent(InputText);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('label', 'Campo');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('conserva lo escrito y lo reemplaza cuando el padre cambia value', async () => {
    const emitidos: string[] = [];
    component.valueChange.subscribe((valor) => emitidos.push(valor));
    fixture.componentRef.setInput('value', 'inicial');
    await fixture.whenStable();
    const control: HTMLInputElement = fixture.nativeElement.querySelector('input');
    expect(control.value).toBe('inicial');

    control.value = 'escrito';
    control.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(emitidos).toEqual(['escrito']);
    expect(control.value).toBe('escrito');

    fixture.componentRef.setInput('value', 'desde el padre');
    await fixture.whenStable();
    expect(control.value).toBe('desde el padre');
  });

  describe('estados KIT UI SAUL3', () => {
    const raiz = (): HTMLElement => fixture.nativeElement;
    const control = (): HTMLInputElement => raiz().querySelector('input')!;
    const error = (): HTMLElement | null => raiz().querySelector('.campo__mensaje-error');
    const pintar = async (): Promise<void> => {
      fixture.detectChanges();
      await fixture.whenStable();
    };

    beforeEach(async () => {
      fixture.componentRef.setInput('label', 'Nombre');
      fixture.componentRef.setInput('id', 'nombre');

      fixture.componentRef.setInput('required', true);
      await pintar();
    });

    it('muestra el asterisco y aria-required, sin error antes de tocar el campo', () => {
      expect(raiz().querySelector('.campo__requerido')).not.toBeNull();
      expect(control().getAttribute('aria-required')).toBe('true');
      expect(error()).toBeNull();
    });

    it('error al salir vacío y éxito al diligenciar', async () => {
      control().dispatchEvent(new Event('blur'));
      await pintar();
      expect(error()?.textContent?.trim()).toBe('Campo requerido*');
      expect(control().getAttribute('aria-invalid')).toBe('true');
      expect(control().getAttribute('aria-describedby')).toBe('nombre-error');

      control().value = 'Adriana';
      control().dispatchEvent(new Event('input'));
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

  describe('aviso de Bloq Mayús', () => {
    const raiz = (): HTMLElement => fixture.nativeElement;
    const control = (): HTMLInputElement => raiz().querySelector('input')!;
    const aviso = (): HTMLElement | null => raiz().querySelector('.campo__ayuda');
    const pintar = async (): Promise<void> => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    const tecla = (tipo: 'keydown' | 'keyup', bloqMayus: boolean): KeyboardEvent => {
      const evento = new KeyboardEvent(tipo, { key: 'a' });
      vi.spyOn(evento, 'getModifierState').mockImplementation(
        (modificador) => modificador === 'CapsLock' && bloqMayus,
      );
      return evento;
    };

    beforeEach(async () => {
      fixture.componentRef.setInput('label', 'Contraseña');
      fixture.componentRef.setInput('id', 'clave');
      fixture.componentRef.setInput('type', 'password');
      await pintar();
    });

    it('aparece al escribir con Bloq Mayús y se asocia al control', async () => {
      control().dispatchEvent(tecla('keydown', true));
      await pintar();

      expect(aviso()?.textContent).toContain('Bloq Mayús');
      expect(control().getAttribute('aria-describedby')).toBe('clave-bloq-mayus');
    });

    it('se oculta cuando Bloq Mayús se desactiva', async () => {
      control().dispatchEvent(tecla('keydown', true));
      control().dispatchEvent(tecla('keyup', false));
      await pintar();

      expect(aviso()).toBeNull();
      expect(control().getAttribute('aria-describedby')).toBeNull();
    });

    it('se oculta al salir del campo', async () => {
      control().dispatchEvent(tecla('keydown', true));
      await pintar();

      control().dispatchEvent(new Event('blur'));
      await pintar();

      expect(aviso()).toBeNull();
    });

    it('convive con el error de validación en aria-describedby', async () => {
      fixture.componentRef.setInput('required', true);
      fixture.componentRef.setInput('validar', true);
      control().dispatchEvent(tecla('keydown', true));
      await pintar();

      expect(control().getAttribute('aria-describedby')).toBe('clave-error clave-bloq-mayus');
    });

    it('no aparece si avisoBloqMayus está desactivado', async () => {
      fixture.componentRef.setInput('avisoBloqMayus', false);
      control().dispatchEvent(tecla('keydown', true));
      await pintar();

      expect(aviso()).toBeNull();
    });
  });
});
