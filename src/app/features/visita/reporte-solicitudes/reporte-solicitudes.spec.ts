import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VisitaService } from '../../../core/services/visita.service';
import { ReporteSolicitudes } from './reporte-solicitudes';

describe('ReporteSolicitudes', () => {
  let fixture: ComponentFixture<ReporteSolicitudes>;
  let component: ReporteSolicitudes;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReporteSolicitudes],
      providers: [{ provide: VisitaService, useValue: { consultarReporteSolicitudes: vi.fn() } }],
    }).compileComponents();

    fixture = TestBed.createComponent(ReporteSolicitudes);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('usa app-calendario para la fecha inicial y la final', () => {
    const calendarios = fixture.nativeElement.querySelectorAll('app-calendario');
    expect(calendarios).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('#reporte-fecha-inicial')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#reporte-fecha-final')).not.toBeNull();
  });

  it('guarda en el formulario la fecha «aaaa-mm-dd» que recibe saul3', () => {
    component.actualizarFecha('fechaInicial', '01/11/2026');
    component.actualizarFecha('fechaFinal', '30/11/2026');

    expect(component.formulario.getRawValue()).toEqual({
      fechaInicial: '2026-11-01',
      fechaFinal: '2026-11-30',
    });
    expect(component.formulario.valid).toBe(true);
  });

  it('mientras la fecha está incompleta el campo queda vacío (requerido)', () => {
    component.actualizarFecha('fechaInicial', '01/11/20');

    expect(component.textoFecha().fechaInicial).toBe('01/11/20');
    expect(component.formulario.controls.fechaInicial.value).toBe('');
    expect(component.formulario.controls.fechaInicial.hasError('required')).toBe(true);
  });

  it('marca el rango inválido si la fecha inicial es mayor que la final', () => {
    component.actualizarFecha('fechaInicial', '30/11/2026');
    component.actualizarFecha('fechaFinal', '01/11/2026');

    expect(component.rangoInvalido).toBe(true);
  });
});
