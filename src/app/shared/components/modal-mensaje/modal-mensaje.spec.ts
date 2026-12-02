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

  it('emite cerrar al pulsar Aceptar', async () => {
    const spy = vi.fn();
    fixture.componentInstance.cerrar.subscribe(spy);
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector('.btn-modal-govco:not(.btn-contorno)') as HTMLButtonElement;
    boton.click();
    expect(spy).toHaveBeenCalled();
  });
});