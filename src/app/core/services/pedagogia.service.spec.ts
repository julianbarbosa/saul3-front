import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PedagogiaService } from './pedagogia.service';

describe('PedagogiaService', () => {
  let service: PedagogiaService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(PedagogiaService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('carga los datos iniciales del formulario de programación', () => {
    service.datosInicialesProgramacionPedagogia().subscribe();

    const request = httpTesting.expectOne('http://localhost:8000/api/pedagogia/inicial');
    expect(request.request.method).toBe('GET');
    request.flush({
      success: true,
      data: { capacitadores: [], pedagogias: [], fechas: [] },
    });
  });

  it('consulta el detalle de una programación por ID', () => {
    service.obtenerDetalleProgramacionPedagogia(4388).subscribe();

    const request = httpTesting.expectOne(
      'http://localhost:8000/api/controlpolicivo/programacionpedagogia/4388',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ success: true, data: { id: 4388 } });
  });

  it('guarda una programación de pedagogía', () => {
    const payload = {
      cupo: 30,
      pedagogia: { id: 15 },
      responsable: { id: 7903 },
      duracion: 60,
      fechaCita: { fecha: '2026-12-10' },
      fechaInicialISO: '2026-12-10T08:00:00-05:00',
      modalidad: 'Presencial' as const,
      lugar: 'Iglesia de La Ermita',
      observaciones: 'Tener en cuenta documento de identidad',
    };

    service.guardarProgramacionPedagogia(payload).subscribe();

    const request = httpTesting.expectOne(
      'http://localhost:8000/api/controlpolicivo/programacionpedagogia',
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush({ success: true, message: 'Programación creada.', data: null });
  });

  it('actualiza una programación de pedagogía por ID', () => {
    const payload = {
      cupo: 20,
      pedagogia: { id: 1 },
      responsable: { id: 7903 },
      duracion: 60,
      fechaCita: { fecha: '2026-12-15' },
      fechaInicialISO: '2026-12-15T09:00:00-05:00',
      modalidad: 'Presencial' as const,
      lugar: 'Iglesia de La Ermita',
      observaciones: 'Tener en cuenta documento de identidad',
    };

    service.actualizarProgramacionPedagogia(4388, payload).subscribe();

    const request = httpTesting.expectOne(
      'http://localhost:8000/api/controlpolicivo/programacionpedagogia/4388',
    );
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(payload);
    request.flush({ success: true, message: 'Programación actualizada.', data: null });
  });

  it('consulta los comportamientos contrarios', () => {
    service.listarComportamientosContrarios().subscribe();

    const request = httpTesting.expectOne(
      'http://localhost:8000/api/controlpolicivo/comportamientocontrario',
    );
    expect(request.request.method).toBe('GET');
    request.flush([{ id: 459, descripcion: 'Acuerdo de Pago' }]);
  });

  it('crea pedagogía con sus comportamientos seleccionados', () => {
    const payload = {
      tipo: 'Comparendo',
      nombre: 'Pedagogía sobre convivencia ciudadana',
      descripcion: 'Actividad pedagógica orientada a fortalecer la convivencia ciudadana.',
      comportamientosIds: [1, 2, 3],
    };

    service.crearPedagogia(payload).subscribe();

    const request = httpTesting.expectOne('http://localhost:8000/api/controlpolicivo/pedagogia');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush({ success: true, message: 'OK', data: null });
  });

  it('consulta los asistentes usando el ID de la programación', () => {
    service.listarAsistentesProgramacion(4388).subscribe();

    const request = httpTesting.expectOne(
      'http://localhost:8000/api/controlpolicivo/registrarasistenciapedagogia/4388',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ success: true, message: 'OK', data: [] });
  });

  it('registra la asistencia con el payload indicado', () => {
    const payload = {
      programacionPedagogia: { id: 4388 },
      data: [
        { idComparendo: 619936, check: true },
        { idComparendo: 619937, check: false },
      ],
    };

    service.registrarAsistenciaPedagogia(payload).subscribe();

    const request = httpTesting.expectOne(
      'http://localhost:8000/api/controlpolicivo/asistentesprogramacionpedagogia',
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush({ success: true, message: 'OK', data: [] });
  });

  it('solicita el PDF de asistencia usando el ID de la programación', () => {
    service.imprimirAsistenciaPedagogia(4388).subscribe();

    const request = httpTesting.expectOne(
      'http://localhost:8000/api/programacion-pedagogia/4388/imprimir-asistencia',
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.responseType).toBe('blob');
    request.flush(new Blob(['pdf']));
  });
});
