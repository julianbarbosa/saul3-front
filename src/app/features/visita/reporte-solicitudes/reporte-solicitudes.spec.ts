import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { VisitaService } from '../../../core/services/visita.service';
import { ReporteSolicitudes } from './reporte-solicitudes';

describe('ReporteSolicitudes', () => {
  let fixture: ComponentFixture<ReporteSolicitudes>;
  let component: ReporteSolicitudes;
  const visitaService = { consultarReporteSolicitudes: vi.fn() };

  beforeEach(async () => {
    visitaService.consultarReporteSolicitudes.mockReset();
    await TestBed.configureTestingModule({
      imports: [ReporteSolicitudes],
      providers: [{ provide: VisitaService, useValue: visitaService }],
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

  it('si no hay solicitudes lo avisa con la alerta Gov.co y se puede cerrar', () => {
    visitaService.consultarReporteSolicitudes.mockReturnValue(
      of({ success: true, data: { total: 0, solicitudes: [] } }),
    );
    component.actualizarFecha('fechaInicial', '01/01/2025');
    component.actualizarFecha('fechaFinal', '31/12/2025');

    component.descargar();
    fixture.detectChanges();

    const alerta: HTMLElement = fixture.nativeElement.querySelector('app-alerta .alerta-govco');
    expect(alerta.textContent).toContain(
      'No se encontraron solicitudes para el periodo seleccionado.',
    );
    expect(alerta.getAttribute('role')).toBe('status');

    (fixture.nativeElement.querySelector('.alerta-govco__cerrar') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-alerta')).toBeNull();
  });

  it('las fechas incompletas se avisan con la alerta de error', () => {
    component.descargar();
    fixture.detectChanges();

    const alerta: HTMLElement = fixture.nativeElement.querySelector('app-alerta .alerta-govco');
    expect(alerta.classList).toContain('alerta-govco--error');
    expect(alerta.textContent).toContain('Seleccione la fecha inicial y la fecha final.');
  });
});
