import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';

import { VisitaListadoFila } from '../../../../core/interfaces/visita.interface';
import { AuthService } from '../../../../core/services/auth.service';
import { VisitaService } from '../../../../core/services/visita.service';
import { AccionesVisita } from './acciones-visita';

const filaVisita = (idvisita: number, radicado: string): VisitaListadoFila => ({
  idvisita,
  idsolicitud: 500 + idvisita,
  radicado,
  direccion: 'CL 23 1 25',
  nombreEstado: 'Pendiente por visita',
  nombreTipoSolicitud: 'Control Preventivo',
});

describe('AccionesVisita', () => {
  let fixture: ComponentFixture<AccionesVisita>;
  let component: AccionesVisita;

  const visitaServiceFalso = {
    editarRadicado: vi.fn(),
  };
  const authFalso = {
    obtenerUsuario: () => ({ roles: ['controlconstrucciones_anularvisita'] }),
  };

  beforeEach(async () => {
    visitaServiceFalso.editarRadicado.mockReset();

    await TestBed.configureTestingModule({
      imports: [AccionesVisita],
      providers: [
        { provide: VisitaService, useValue: visitaServiceFalso },
        { provide: AuthService, useValue: authFalso },
        { provide: Router, useValue: { navigate: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AccionesVisita);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('no muestra el modal sin visita seleccionada', () => {
    expect(fixture.nativeElement.querySelector('.modal')).toBeNull();
  });

  it('muestra el modal con la visita recibida', async () => {
    fixture.componentRef.setInput('visita', filaVisita(11, 'R-1'));
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Acciones visita No. 11');
  });

  it('al cambiar de visita reinicia el mensaje, el modo de edición y el radicado', async () => {
    fixture.componentRef.setInput('visita', filaVisita(11, 'R-1'));
    await fixture.whenStable();
    expect(component.nuevoRadicado()).toBe('R-1');

    component.nuevoRadicado.set('R-editado');
    component.editandoRadicado.set(true);
    component.mensaje.set({ tipo: 'danger', texto: 'Falló' });

    fixture.componentRef.setInput('visita', filaVisita(12, 'R-2'));
    await fixture.whenStable();

    expect(component.nuevoRadicado()).toBe('R-2');
    expect(component.editandoRadicado()).toBe(false);
    expect(component.mensaje()).toBeNull();
  });

  it('guarda el radicado y muestra el mensaje de éxito sin interacción adicional', async () => {
    visitaServiceFalso.editarRadicado.mockReturnValue(of({ success: true }));
    let avisos = 0;
    component.actualizado.subscribe(() => avisos++);
    fixture.componentRef.setInput('visita', filaVisita(11, 'R-1'));
    await fixture.whenStable();

    component.nuevoRadicado.set('  R-9  ');
    component.guardarRadicado();
    await fixture.whenStable();

    expect(visitaServiceFalso.editarRadicado).toHaveBeenCalledWith(11, 'R-9');
    expect(fixture.nativeElement.textContent).toContain('Radicado actualizado.');
    expect(avisos).toBe(1);
  });

  it('exige radicado antes de guardar', async () => {
    fixture.componentRef.setInput('visita', filaVisita(11, ''));
    await fixture.whenStable();

    component.guardarRadicado();
    await fixture.whenStable();

    expect(visitaServiceFalso.editarRadicado).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Debe ingresar el número de radicado.');
  });
});
