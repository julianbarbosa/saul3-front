import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import { ResponseI } from 'src/app/core/interfaces/response.interface';
import { BusquedaStateService } from 'src/app/core/services/busqueda-state.service';
import { ComparendoService } from 'src/app/core/services/comparendo.service';
import { DetalleComparendoComponent } from './detalle-comparendo.component';

describe('DetalleComparendoComponent', () => {
  let fixture: ComponentFixture<DetalleComparendoComponent>;
  let estado: BusquedaStateService;

  const comparendoFalso = {
    getDetalleComparendo: vi.fn(),
  };

  const texto = (): string => fixture.nativeElement.textContent;

  beforeEach(async () => {
    comparendoFalso.getDetalleComparendo.mockReset();

    await TestBed.configureTestingModule({
      imports: [DetalleComparendoComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ComparendoService, useValue: comparendoFalso },
      ],
    }).compileComponents();

    estado = TestBed.inject(BusquedaStateService);
    estado.comparendoId = null;
    estado.identificacion = null;

    fixture = TestBed.createComponent(DetalleComparendoComponent);
  });

  it('muestra el error cuando no hay comparendo seleccionado', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    expect(comparendoFalso.getDetalleComparendo).not.toHaveBeenCalled();
    expect(texto()).toContain('No se encontró el comparendo');
  });

  it('pasa de «cargando» a «error» cuando la consulta falla, sin interacción adicional', async () => {
    const respuesta$ = new Subject<ResponseI>();
    comparendoFalso.getDetalleComparendo.mockReturnValue(respuesta$);
    estado.comparendoId = 15;

    fixture.detectChanges();
    expect(fixture.componentInstance.cargando()).toBe(true);
    expect(texto()).toContain('Consultando información del comparendo');

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    respuesta$.error(new Error('fallo de red'));
    await fixture.whenStable();

    expect(fixture.componentInstance.cargando()).toBe(false);
    expect(texto()).not.toContain('Consultando información del comparendo');
    expect(texto()).toContain('No se encontró el comparendo');
  });

  it('avanza al paso 2 de la objeción solo si acepta la advertencia', () => {
    const componente = fixture.componentInstance;

    componente.abrirModalObjecion();
    expect(componente.mostrarModalObjecion()).toBe(true);
    expect(componente.pasoModalObjecion()).toBe(1);

    componente.avanzarConfirmacion();
    expect(componente.pasoModalObjecion()).toBe(1);

    componente.aceptaAdvertencia.set(true);
    componente.avanzarConfirmacion();
    expect(componente.pasoModalObjecion()).toBe(2);

    componente.cerrarModalObjecion();
    expect(componente.mostrarModalObjecion()).toBe(false);
    expect(componente.aceptaAdvertencia()).toBe(false);
  });
});
