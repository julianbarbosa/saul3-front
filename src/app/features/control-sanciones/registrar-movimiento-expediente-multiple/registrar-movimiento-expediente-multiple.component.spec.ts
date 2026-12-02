import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import { ExpedienteListadoItem, InspeccionItem } from '../../../core/interfaces/control-sanciones-expediente.interface';
import { ControlSancionesExpedienteService } from '../../../core/services/control-sanciones-expediente.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { RegistrarMovimientoExpedienteMultipleComponent } from './registrar-movimiento-expediente-multiple.component';

const fila = (id: number, nombre: string): ExpedienteListadoItem =>
  ({ id, formato: `RNMC-${id}`, nombre, expediente: `EXP-${id}`, updatedAt: null }) as unknown as ExpedienteListadoItem;

describe('RegistrarMovimientoExpedienteMultipleComponent', () => {
  let fixture: ComponentFixture<RegistrarMovimientoExpedienteMultipleComponent>;
  let expedientes$: Subject<ExpedienteListadoItem[]>;

  const apiFalso = {
    listarInspecciones: vi.fn(),
    listarExpedientesPorEstado: vi.fn(),
    registrarMovimientoMultiple: vi.fn(),
  };

  const texto = (): string => fixture.nativeElement.textContent;

  beforeEach(async () => {
    expedientes$ = new Subject<ExpedienteListadoItem[]>();
    apiFalso.listarInspecciones.mockReset().mockReturnValue(new Subject<InspeccionItem[]>());
    apiFalso.listarExpedientesPorEstado.mockReset().mockReturnValue(expedientes$);
    apiFalso.registrarMovimientoMultiple.mockReset();

    await TestBed.configureTestingModule({
      imports: [RegistrarMovimientoExpedienteMultipleComponent],
      providers: [
        provideRouter([]),
        { provide: ControlSancionesExpedienteService, useValue: apiFalso },
        { provide: PermisosService, useValue: { tiene: () => true } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RegistrarMovimientoExpedienteMultipleComponent);
  });

  it('consulta los pendientes al abrir y pinta la lista cuando llega la respuesta, sin interacción adicional', async () => {
    fixture.detectChanges();
    expect(apiFalso.listarExpedientesPorEstado).toHaveBeenCalledWith('pendiente', '');
    expect(fixture.componentInstance.cargando()).toBe(true);

    expedientes$.next([fila(1, 'Ana Pérez'), fila(2, 'Luis Gómez')]);
    await fixture.whenStable();

    expect(fixture.componentInstance.cargando()).toBe(false);
    expect(texto()).toContain('Ana Pérez');
    expect(texto()).toContain('Luis Gómez');
  });

  it('muestra el mensaje de error cuando falla la consulta', async () => {
    fixture.detectChanges();

    expedientes$.error(new Error('fallo'));
    await fixture.whenStable();

    expect(texto()).toContain('Error al consultar expedientes.');
    expect(fixture.componentInstance.cargando()).toBe(false);
  });

  it('pide seleccionar al menos un expediente antes de registrar el movimiento', async () => {
    fixture.detectChanges();
    expedientes$.next([fila(1, 'Ana Pérez')]);
    await fixture.whenStable();

    fixture.componentInstance.registrarMovimiento('enviadotesoreria');
    await fixture.whenStable();

    expect(apiFalso.registrarMovimientoMultiple).not.toHaveBeenCalled();
    expect(texto()).toContain('Seleccione al menos un expediente.');
  });

  it('al cambiar a un estado que exige inspección espera a que se elija antes de consultar', () => {
    fixture.detectChanges();
    apiFalso.listarExpedientesPorEstado.mockClear();

    fixture.componentInstance.seleccionarEstado('rechazado');

    expect(apiFalso.listarExpedientesPorEstado).not.toHaveBeenCalled();
    expect(fixture.componentInstance.requiereInspeccion()).toBe(true);
  });
});
