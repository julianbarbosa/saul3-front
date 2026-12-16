import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { VisitaService } from '../../../../core/services/visita.service';
import { RespuestaVisita } from './respuesta-visita';

describe('RespuestaVisita', () => {
  let fixture: ComponentFixture<RespuestaVisita>;
  let component: RespuestaVisita;
  let servicio: { guardarRespuestaSolicitante: ReturnType<typeof vi.fn> };

  async function crear(opciones: { respuesta?: string | null; muestra?: boolean; bloqueado?: boolean } = {}) {
    servicio = { guardarRespuestaSolicitante: vi.fn(() => of({ success: true })) };
    await TestBed.configureTestingModule({
      imports: [RespuestaVisita],
      providers: [{ provide: VisitaService, useValue: servicio }],
    }).compileComponents();

    fixture = TestBed.createComponent(RespuestaVisita);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('idVisita', 4063);
    fixture.componentRef.setInput('respuestaGuardada', opciones.respuesta ?? null);
    fixture.componentRef.setInput('muestraRespuesta', opciones.muestra ?? true);
    fixture.componentRef.setInput('bloqueado', opciones.bloqueado ?? false);
    fixture.detectChanges();
  }

  function etiquetas(): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('label')).map((l: unknown) =>
      ((l as HTMLLabelElement).textContent ?? '').trim(),
    );
  }

  it('muestra los dos cuadros con la respuesta guardada', async () => {
    await crear({ respuesta: 'LA CASA NO CORRESPONDE' });

    expect(etiquetas()).toEqual(['Comentarios internos del proceso', 'Respuesta a solicitante']);
    // El id se repite en <app-textarea>; se toma el <textarea> real (el segundo cuadro).
    const cuadro: HTMLTextAreaElement = fixture.nativeElement.querySelectorAll('textarea')[1];
    expect(cuadro.value).toBe('LA CASA NO CORRESPONDE');
  });

  it('oculta la respuesta cuando el tipo de visita no la tiene (anexo LIOEP)', async () => {
    await crear({ muestra: false });

    expect(etiquetas()).toEqual(['Comentarios internos del proceso']);
  });

  it('guarda la respuesta al salir del cuadro solo si cambió', async () => {
    await crear({ respuesta: 'texto' });

    component.guardarRespuesta('texto');
    expect(servicio.guardarRespuestaSolicitante).not.toHaveBeenCalled();

    component.guardarRespuesta('texto nuevo');
    expect(servicio.guardarRespuestaSolicitante).toHaveBeenCalledWith(4063, 'texto nuevo');

    component.guardarRespuesta('texto nuevo');
    expect(servicio.guardarRespuestaSolicitante).toHaveBeenCalledTimes(1);
  });

  it('no guarda en modo bloqueado', async () => {
    await crear({ bloqueado: true });

    component.guardarRespuesta('cambio');

    expect(servicio.guardarRespuestaSolicitante).not.toHaveBeenCalled();
  });

  it('muestra el mensaje del backend si falla y permite reintentar', async () => {
    await crear();
    servicio.guardarRespuestaSolicitante.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 422, error: { msg: 'Error. La visita no se puede modificar.' } })),
    );

    component.guardarRespuesta('algo');
    expect(component.mensajeError()).toBe('Error. La visita no se puede modificar.');

    component.guardarRespuesta('algo');
    expect(servicio.guardarRespuestaSolicitante).toHaveBeenCalledTimes(2);
  });

  it('conserva el comentario interno sin llamar al backend', async () => {
    await crear();

    component.comentarioInterno.set('Revisar planos');

    expect(component.comentarioInterno()).toBe('Revisar planos');
    expect(servicio.guardarRespuestaSolicitante).not.toHaveBeenCalled();
  });
});
