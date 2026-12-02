import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import { ResponseI } from 'src/app/core/interfaces/response.interface';
import { BusquedaStateService } from 'src/app/core/services/busqueda-state.service';
import { ComparendoService } from 'src/app/core/services/comparendo.service';
import { ListaComparendosComponent } from './lista-comparendos.component';

const filaApi = (id: number, descripcion: string): Record<string, unknown> => ({
  comparendo: id,
  numero_formato: `RNMC-${id}`,
  fecha_comparendo: '2026-11-20 10:00:00',
  descripcion,
  comportamientocontrario: descripcion,
});

describe('ListaComparendosComponent', () => {
  let fixture: ComponentFixture<ListaComparendosComponent>;
  let estado: BusquedaStateService;

  const comparendoFalso = {
    getComparendosPorIdentificacion: vi.fn(),
  };

  const texto = (): string => fixture.nativeElement.textContent;

  beforeEach(async () => {
    comparendoFalso.getComparendosPorIdentificacion.mockReset();

    await TestBed.configureTestingModule({
      imports: [ListaComparendosComponent],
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

    fixture = TestBed.createComponent(ListaComparendosComponent);
  });

  it('muestra la lista que entrega el padre y filtra por texto', async () => {
    fixture.componentRef.setInput('embebido', true);
    fixture.componentRef.setInput('comparendos', [
      filaApi(1, 'Ruido excesivo'),
      filaApi(2, 'Arrojar basura'),
    ]);
    await fixture.whenStable();
    expect(texto()).toContain('Ruido excesivo');
    expect(texto()).toContain('Arrojar basura');

    fixture.componentInstance.filtro.set('basura');
    await fixture.whenStable();

    expect(texto()).not.toContain('Ruido excesivo');
    expect(texto()).toContain('Arrojar basura');
  });

  it('al cambiar la lista del padre reinicia el filtro y la página', async () => {
    const componente = fixture.componentInstance;
    fixture.componentRef.setInput('embebido', true);
    fixture.componentRef.setInput('comparendos', [filaApi(1, 'Ruido excesivo')]);
    await fixture.whenStable();
    componente.filtro.set('ruido');
    componente.page.set(3);

    fixture.componentRef.setInput('comparendos', [filaApi(9, 'Otra infracción')]);
    await fixture.whenStable();

    expect(componente.filtro()).toBe('');
    expect(componente.page()).toBe(1);
    expect(texto()).toContain('Otra infracción');
  });

  it('muestra los comparendos cuando llega la respuesta, sin interacción adicional', async () => {
    const respuesta$ = new Subject<ResponseI>();
    comparendoFalso.getComparendosPorIdentificacion.mockReturnValue(respuesta$);
    estado.identificacion = '123456';

    fixture.detectChanges();
    expect(comparendoFalso.getComparendosPorIdentificacion).toHaveBeenCalledWith(
      '123456',
      undefined,
    );
    expect(fixture.componentInstance.cargando()).toBe(true);

    respuesta$.next({ data: [filaApi(5, 'Parqueo indebido')] } as unknown as ResponseI);
    await fixture.whenStable();

    expect(fixture.componentInstance.cargando()).toBe(false);
    expect(texto()).toContain('Parqueo indebido');
  });

  it('pagina de cinco en cinco y reinicia la página al filtrar', async () => {
    const filas = Array.from({ length: 7 }, (_, i) => filaApi(i + 1, `Infracción ${i + 1}`));
    fixture.componentRef.setInput('embebido', true);
    fixture.componentRef.setInput('comparendos', filas);
    await fixture.whenStable();
    const componente = fixture.componentInstance;

    expect(componente.comparendosPaginados().length).toBe(5);
    componente.page.set(2);
    expect(componente.comparendosPaginados().length).toBe(2);

    componente.filtro.set('Infracción 7');
    expect(componente.page()).toBe(1);
    expect(componente.comparendosFiltrados().length).toBe(1);
  });

  it('abre el modal de objeción en el paso 1 y avanza solo si acepta la advertencia', async () => {
    const componente = fixture.componentInstance;
    const comparendo = componente.listaComparendos;
    fixture.componentRef.setInput('embebido', true);
    fixture.componentRef.setInput('comparendos', [filaApi(1, 'Ruido excesivo')]);
    await fixture.whenStable();

    componente.abrirModalObjecion(comparendo()[0]!);
    await fixture.whenStable();
    expect(componente.mostrarModalObjecion()).toBe(true);
    expect(componente.pasoModalObjecion()).toBe(1);

    componente.avanzarConfirmacion();
    expect(componente.pasoModalObjecion()).toBe(1);

    componente.aceptaAdvertencia.set(true);
    componente.avanzarConfirmacion();
    await fixture.whenStable();
    expect(componente.pasoModalObjecion()).toBe(2);

    componente.cerrarModalObjecion();
    await fixture.whenStable();
    expect(componente.mostrarModalObjecion()).toBe(false);
    expect(componente.comparendoParaObjetar()).toBeNull();
  });

  it('deja de escuchar la consulta al destruirse el componente', () => {
    const respuesta$ = new Subject<ResponseI>();
    comparendoFalso.getComparendosPorIdentificacion.mockReturnValue(respuesta$);
    estado.identificacion = '123456';
    fixture.detectChanges();
    expect(respuesta$.observed).toBe(true);

    fixture.destroy();

    expect(respuesta$.observed).toBe(false);
  });

  it('cancela la descarga de un certificado al destruirse el componente', () => {
    const http = TestBed.inject(HttpTestingController);

    fixture.componentInstance.descargarCertificado(9);
    const peticion = http.expectOne((req) => req.url.includes('certificadoinscripcionpedagogia/9'));
    fixture.destroy();

    expect(peticion.cancelled).toBe(true);
  });

  it('deja terminar la petición del recibo pero no descarga si el componente ya se destruyó', () => {
    const http = TestBed.inject(HttpTestingController);
    const crearUrl = vi
      .fn<(blob: Blob) => string>()
      .mockReturnValue('blob:http://localhost/temporal');
    URL.createObjectURL = crearUrl;
    fixture.componentRef.setInput('identificacion', '123456789');

    fixture.componentInstance.descargarReciboPago(4);
    const peticion = http.expectOne((req) =>
      req.url.includes('crearrecibosidcomparendo/4/123456789'),
    );
    fixture.destroy();

    expect(peticion.cancelled).toBe(false);
    peticion.flush(new Blob(['pdf']));
    expect(crearUrl).not.toHaveBeenCalled();
  });

  it('expande y contrae el texto largo sin mutar el conjunto anterior', () => {
    const componente = fixture.componentInstance;
    const antes = componente.expandidos();

    componente.toggleExpandido(1);
    expect(componente.expandidos().has(1)).toBe(true);
    expect(antes.has(1)).toBe(false);

    componente.toggleExpandido(1);
    expect(componente.expandidos().has(1)).toBe(false);
  });
});
