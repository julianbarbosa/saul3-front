import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideEchartsCore } from 'ngx-echarts';
import { of } from 'rxjs';
import { IndicadorGrupoService } from '../../../core/services/indicador-grupo.service';
import { IndicadorGrupo } from './indicador-grupo';

describe('IndicadorGrupo', () => {
  let component: IndicadorGrupo;
  let fixture: ComponentFixture<IndicadorGrupo>;

  beforeEach(async () => {
    const serviceSpy = {
      consultarIndicadoresGrupo: vi.fn().mockReturnValue(
        of({
          revisionesPorFuncionario: [
            {
              colaborador: 'Ana López',
              pendiente: 2,
              aprobada: 5,
              rechazado: 1,
              cerrarporpago: 0,
            },
          ],
          movimientosPorEstado: [{ estado: 'aprobada', cantidad: 5 }],
          ingresosPorInspeccion: [{ inspeccion: 'Inspección 1', cantidad: 3 }],
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [IndicadorGrupo],
      providers: [
        provideEchartsCore({ echarts: () => import('echarts') }),
        { provide: IndicadorGrupoService, useValue: serviceSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(IndicadorGrupo);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});