import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';

import { ControlSancionesExpedienteService } from '../../../core/services/control-sanciones-expediente.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { RegistrarMovimientoExpedienteComponent } from './registrar-movimiento-expediente.component';

const NUMERO_EXPEDIENTE = '76-001-6-2026-212456';

describe('RegistrarMovimientoExpedienteComponent', () => {
  let fixture: ComponentFixture<RegistrarMovimientoExpedienteComponent>;
  let comparendo$: Subject<unknown>;

  const apiFalso = {
    buscarComparendo: vi.fn(),
    obtenerExpedientePorComparendo: vi.fn(),
    historialMovimientos: vi.fn(),
    consultarPago: vi.fn(),
    consultarExpedienteFisico: vi.fn(),
    listarResponsables: vi.fn(),
    registrarMovimiento: vi.fn(),
  };

  const texto = (): string => fixture.nativeElement.textContent;

  beforeEach(async () => {
    comparendo$ = new Subject<unknown>();
    apiFalso.buscarComparendo.mockReset().mockReturnValue(comparendo$);
    apiFalso.obtenerExpedientePorComparendo.mockReset().mockReturnValue(of(null));
    apiFalso.historialMovimientos.mockReset().mockReturnValue(of([]));
    apiFalso.consultarPago.mockReset().mockReturnValue(of(null));
    apiFalso.consultarExpedienteFisico.mockReset().mockReturnValue(of({ expedientefisico: 1 }));
    apiFalso.listarResponsables.mockReset().mockReturnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [RegistrarMovimientoExpedienteComponent],
      providers: [
        provideRouter([]),
        { provide: ControlSancionesExpedienteService, useValue: apiFalso },
        { provide: PermisosService, useValue: { tiene: () => true, userId: () => 1 } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RegistrarMovimientoExpedienteComponent);
    fixture.detectChanges();
  });

  it('muestra el comparendo cuando llega la respuesta de la búsqueda, sin interacción adicional', async () => {
    const componente = fixture.componentInstance;
    componente.busqueda.comparendo = NUMERO_EXPEDIENTE;

    componente.buscar();
    expect(apiFalso.buscarComparendo).toHaveBeenCalledWith(NUMERO_EXPEDIENTE);

    comparendo$.next({
      success: true,
      data: { id: 9, expediente: NUMERO_EXPEDIENTE, nombreInfractor: 'Marta Díaz' },
    });
    await fixture.whenStable();

    expect(componente.cargando).toBe(false);
    expect(texto()).toContain('Marta Díaz');
    expect(texto()).not.toContain('Número expediente');
  });

  it('avisa en el modal cuando la búsqueda no encuentra información', async () => {
    const componente = fixture.componentInstance;
    componente.busqueda.comparendo = NUMERO_EXPEDIENTE;

    componente.buscar();
    comparendo$.next({ success: false, msg: 'Expediente inexistente.' });
    await fixture.whenStable();

    expect(componente.modalMensajeVisible).toBe(true);
    expect(texto()).toContain('Expediente inexistente.');
  });

  it('no consulta cuando el número de expediente está incompleto', async () => {
    fixture.componentInstance.buscar();
    await fixture.whenStable();

    expect(apiFalso.buscarComparendo).not.toHaveBeenCalled();
    expect(texto()).toContain('Indique el número de expediente completo.');
  });
});
