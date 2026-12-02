import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import { ResponseI } from 'src/app/core/interfaces/response.interface';
import { BusquedaStateService } from 'src/app/core/services/busqueda-state.service';
import { ComparendoService } from 'src/app/core/services/comparendo.service';
import { MainComponent } from './main.component';

describe('MainComponent', () => {
  let fixture: ComponentFixture<MainComponent>;
  let estado: BusquedaStateService;

  const comparendoFalso = {
    getTiposDocIdentificacionRnmc: vi.fn(),
    getComparendosPorIdentificacion: vi.fn(),
  };

  const texto = (): string => fixture.nativeElement.textContent;

  beforeEach(async () => {
    comparendoFalso.getTiposDocIdentificacionRnmc.mockReset();
    comparendoFalso.getComparendosPorIdentificacion.mockReset();

    await TestBed.configureTestingModule({
      imports: [MainComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ComparendoService, useValue: comparendoFalso },
      ],
    }).compileComponents();

    estado = TestBed.inject(BusquedaStateService);
    estado.identificacion = null;
    estado.tipo = undefined;
    estado.comparendosConsulta = null;
  });

  it('muestra los tipos de identificación cuando llegan, sin interacción adicional', async () => {
    const tipos$ = new Subject<unknown>();
    comparendoFalso.getTiposDocIdentificacionRnmc.mockReturnValue(tipos$);
    fixture = TestBed.createComponent(MainComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('select option')).toHaveLength(1);

    tipos$.next([{ id: 1, tipo: 'CC', nombre: 'Cédula de ciudadanía', numDigitos: 10, rnmcId: 1 }]);
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelectorAll('select option')).toHaveLength(2);
    expect(texto()).toContain('Cédula de ciudadanía');
  });

  it('pasa del formulario a los resultados cuando llega la respuesta de la búsqueda', async () => {
    comparendoFalso.getTiposDocIdentificacionRnmc.mockReturnValue(new Subject<unknown>());
    const respuesta$ = new Subject<ResponseI>();
    comparendoFalso.getComparendosPorIdentificacion.mockReturnValue(respuesta$);
    fixture = TestBed.createComponent(MainComponent);
    fixture.detectChanges();
    const componente = fixture.componentInstance;

    componente.buscarForm.patchValue({ identificacion: '12345' });
    componente.onBuscar();
    await fixture.whenStable();
    expect(componente.cargandoBusqueda()).toBe(true);
    expect(texto()).toContain('Buscando…');

    respuesta$.next({
      data: [{ comparendo: 3, numero_formato: 'RNMC-3', descripcion: 'Parqueo indebido' }],
    } as unknown as ResponseI);
    await fixture.whenStable();

    expect(componente.cargandoBusqueda()).toBe(false);
    expect(componente.busquedaRealizada()).toBe(true);
    expect(texto()).toContain('Parqueo indebido');
  });

  it('limpiar vuelve al formulario y borra la consulta guardada', async () => {
    comparendoFalso.getTiposDocIdentificacionRnmc.mockReturnValue(new Subject<unknown>());
    estado.identificacion = '999';
    estado.comparendosConsulta = [{ comparendo: 1, descripcion: 'Ruido' }];
    fixture = TestBed.createComponent(MainComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.busquedaRealizada()).toBe(true);

    fixture.componentInstance.limpiar();
    await fixture.whenStable();

    expect(fixture.componentInstance.busquedaRealizada()).toBe(false);
    expect(estado.comparendosConsulta).toBeNull();
    expect(estado.identificacion).toBeNull();
  });
});
