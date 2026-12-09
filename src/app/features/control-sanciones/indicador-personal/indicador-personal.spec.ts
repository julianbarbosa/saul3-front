import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideEchartsCore } from 'ngx-echarts';
import { of } from 'rxjs';
import { IndicadorPersonalService } from '../../../core/services/indicador-personal.service';
import { IndicadorPersonal } from './indicador-personal';

describe('IndicadorPersonal', () => {
  let component: IndicadorPersonal;
  let fixture: ComponentFixture<IndicadorPersonal>;
  let serviceSpy: { consultarIndicadoresPersonales: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    serviceSpy = {
      consultarIndicadoresPersonales: vi.fn().mockReturnValue(
        of({
          revisiones: {
            colaborador: 'Juan Pérez',
            pendiente: 5,
            aprobada: 12,
            rechazado: 3,
            cerrarporpago: 4,
          },
          movimientosPorEstado: [
            { estado: 'aprobada', cantidad: 12 },
            { estado: 'rechazado', cantidad: 3 },
          ],
          ingresosPorInspeccion: [
            { inspeccion: 'Inspección 1', cantidad: 9 },
            { inspeccion: 'Inspección 2', cantidad: 6 },
          ],
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [IndicadorPersonal],
      providers: [
        provideEchartsCore({ echarts: () => import('echarts') }),
        { provide: IndicadorPersonalService, useValue: serviceSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(IndicadorPersonal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('debe crearse correctamente', () => {
    expect(component).toBeTruthy();
  });

  it('debe invalidar el rango cuando fechaInicial > fechaFinal', () => {
    component.fechaInicial.set('10/05/2026');
    component.fechaFinal.set('01/05/2026');
    expect(component.rangoInvalido()).toBe(true);
    expect(component.puedeConsultar()).toBe(false);
  });

  it('debe consultar enviando fechas ISO y calcular totales correctamente', () => {
    component.fechaInicial.set('01/05/2026');
    component.fechaFinal.set('31/05/2026');
    component.consultar();

    expect(serviceSpy.consultarIndicadoresPersonales).toHaveBeenCalledWith('2026-05-01', '2026-05-31');
    expect(component.totalGestionadas()).toBe(24);
    expect(component.totalMovimientosEstado()).toBe(15);
    expect(component.totalIngresosInspeccion()).toBe(15);
  });
});
