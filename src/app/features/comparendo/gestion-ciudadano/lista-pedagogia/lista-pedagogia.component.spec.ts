import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';

import { ResponseI } from 'src/app/core/interfaces/response.interface';
import { BusquedaStateService } from 'src/app/core/services/busqueda-state.service';
import { PedagogiaService, ProgramacionPedagogia } from 'src/app/core/services/pedagogia.service';
import { ListaPedagogiaComponent } from './lista-pedagogia.component';

const curso = (nombre: string): ProgramacionPedagogia => ({
  idProgramacionPedagogia: 1,
  idpedagogia: 7,
  duracion: 2,
  fecha: '2026-12-15',
  hora: '08:00',
  nombrePedagogia: nombre,
  descripcionPedagogia: 'Taller de convivencia',
  lugar: 'Sede Norte',
  salonVirtual: null,
  modalidad: 'presencial',
  observaciones: null,
});

const respuesta = (cursos: ProgramacionPedagogia[]): ResponseI =>
  ({ success: true, data: cursos }) as unknown as ResponseI;

describe('ListaPedagogiaComponent', () => {
  let fixture: ComponentFixture<ListaPedagogiaComponent>;
  let estado: BusquedaStateService;

  const pedagogiaFalso = {
    getProgramacionPedagogia: vi.fn(),
    inscribirPedagogia: vi.fn(),
  };

  beforeEach(async () => {
    pedagogiaFalso.getProgramacionPedagogia.mockReset();
    pedagogiaFalso.inscribirPedagogia.mockReset();
    pedagogiaFalso.getProgramacionPedagogia.mockReturnValue(of(respuesta([curso('Convivencia')])));

    await TestBed.configureTestingModule({
      imports: [ListaPedagogiaComponent],
      providers: [provideRouter([]), { provide: PedagogiaService, useValue: pedagogiaFalso }],
    }).compileComponents();

    estado = TestBed.inject(BusquedaStateService);
    estado.expediente = null;
    estado.identificacion = null;
    estado.comparendoId = null;

    fixture = TestBed.createComponent(ListaPedagogiaComponent);
  });

  it('consulta una sola vez al iniciar y muestra los cursos sin interacción adicional', async () => {
    fixture.componentRef.setInput('numeroComparendo', 'RNMC-1');
    fixture.componentRef.setInput('identificacionEntrada', '123');
    await fixture.whenStable();

    expect(pedagogiaFalso.getProgramacionPedagogia).toHaveBeenCalledTimes(1);
    expect(pedagogiaFalso.getProgramacionPedagogia).toHaveBeenCalledWith('RNMC-1', '123');
    expect(fixture.nativeElement.textContent).toContain('Convivencia');
  });

  it('vuelve a consultar cuando cambia una entrada después de la carga inicial', async () => {
    fixture.componentRef.setInput('numeroComparendo', 'RNMC-1');
    fixture.componentRef.setInput('identificacionEntrada', '123');
    await fixture.whenStable();

    pedagogiaFalso.getProgramacionPedagogia.mockReturnValue(of(respuesta([curso('Reciclaje')])));
    fixture.componentRef.setInput('numeroComparendo', 'RNMC-2');
    await fixture.whenStable();

    expect(pedagogiaFalso.getProgramacionPedagogia).toHaveBeenCalledTimes(2);
    expect(pedagogiaFalso.getProgramacionPedagogia).toHaveBeenLastCalledWith('RNMC-2', '123');
    expect(fixture.nativeElement.textContent).toContain('Reciclaje');
  });

  it('muestra la pantalla de éxito cuando llega la respuesta de la inscripción, sin interacción adicional', async () => {
    const inscripcion$ = new Subject<unknown>();
    pedagogiaFalso.inscribirPedagogia.mockReturnValue(inscripcion$);
    estado.comparendoId = 55;
    fixture.componentRef.setInput('numeroComparendo', 'RNMC-1');
    fixture.componentRef.setInput('identificacionEntrada', '123');
    await fixture.whenStable();
    const componente = fixture.componentInstance;

    componente.inscribirCurso(curso('Convivencia'));
    componente.onContactoChange('3001234567');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Verifique los datos');

    componente.confirmarInscripcion();
    expect(pedagogiaFalso.inscribirPedagogia).toHaveBeenCalledWith('123', 55, 1, '3001234567');

    inscripcion$.next({ success: true, id: 901 });
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('¡Inscripción Exitosa!');
    expect(fixture.nativeElement.textContent).toContain('901');
  });

  it('marca el contacto como inválido si no empieza por 3 y no consulta al servidor', async () => {
    fixture.componentRef.setInput('numeroComparendo', 'RNMC-1');
    fixture.componentRef.setInput('identificacionEntrada', '123');
    await fixture.whenStable();
    const componente = fixture.componentInstance;

    componente.inscribirCurso(curso('Convivencia'));
    componente.onContactoChange('1234567890');
    componente.confirmarInscripcion();
    await fixture.whenStable();

    expect(componente.contactoInvalido()).toBe(true);
    expect(pedagogiaFalso.inscribirPedagogia).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('comenzando con 3');
  });

  it('avisa que faltan datos cuando no hay número ni identificación', async () => {
    await fixture.whenStable();

    expect(pedagogiaFalso.getProgramacionPedagogia).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Faltan datos para consultar');
  });
});
