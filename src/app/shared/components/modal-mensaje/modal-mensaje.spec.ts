import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ModalMensajeComponent } from './modal-mensaje';

describe('ModalMensajeComponent', () => {
  let fixture: ComponentFixture<ModalMensajeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ModalMensajeComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ModalMensajeComponent);
    fixture.componentRef.setInput('titulo', 'Título de la alerta');
    fixture.componentRef.setInput('mensaje', 'Detalle');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('el botón secundario es azul por defecto y toma el color que se le pida', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('etiquetaBotonSecundario', 'Anular asignación');
    fixture.detectChanges();
    const secundario = () =>
      fixture.nativeElement.querySelectorAll('.modal-acciones button')[1] as HTMLButtonElement;
    expect(secundario().classList).not.toContain('ssj-boton--advertencia');

    fixture.componentRef.setInput('varianteBotonSecundario', 'advertencia');
    fixture.detectChanges();
    expect(secundario().classList).toContain('ssj-boton--advertencia');
  });

  it('no muestra el modal si visible es false', () => {
    fixture.componentRef.setInput('visible', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.container-modal-govco')).toBeNull();
  });

  it('muestra estructura Gov.co y variante éxito', async () => {
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('variante', 'exito');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.modal-success-icon')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.success-govco')?.textContent).toContain(
      'Título de la alerta',
    );
  });

  it('usa el icono de contorno de cada alerta y no muestra cierre', () => {
    const casos = [
      ['advertencia', 'bi-exclamation-circle', 'warning-govco'],
      ['error', 'bi-x-circle', 'error-govco'],
      ['exito', 'bi-check-circle', 'success-govco'],
      ['info', 'bi-info-circle', 'confirmation-govco'],
    ] as const;

    for (const [variante, icono, titulo] of casos) {
      fixture.componentRef.setInput('visible', true);
      fixture.componentRef.setInput('variante', variante);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector(`.${icono}`)).not.toBeNull();
      expect(fixture.nativeElement.querySelector(`.${titulo}`)).not.toBeNull();
      expect(fixture.nativeElement.querySelector('.modal-cerrar')).toBeNull();
    }
  });

  it('en contenido muestra cierre y subtítulo, sin icono', () => {
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('variante', 'contenido');
    fixture.componentRef.setInput('subtitulo', 'Subtítulo');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.modal-icon')).toBeNull();
    expect(fixture.nativeElement.querySelector('.modal-cerrar')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Subtítulo');
    expect(fixture.nativeElement.textContent).toContain('Título de la alerta');
  });

  it('emite cerrar al pulsar Aceptar', async () => {
    const spy = vi.fn();
    fixture.componentInstance.cerrar.subscribe(spy);
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();

    const boton = Array.from(fixture.nativeElement.querySelectorAll('button')).find((elemento) =>
      (elemento as HTMLButtonElement).textContent?.includes('Aceptar'),
    ) as HTMLButtonElement;
    boton.click();
    expect(spy).toHaveBeenCalled();
  });
});