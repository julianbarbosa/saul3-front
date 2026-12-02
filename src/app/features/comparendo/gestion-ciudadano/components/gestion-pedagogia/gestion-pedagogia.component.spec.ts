import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GestionPedagogiaComponent } from './gestion-pedagogia.component';

describe('GestionPedagogiaComponent', () => {
  let component: GestionPedagogiaComponent;
  let fixture: ComponentFixture<GestionPedagogiaComponent>;
  let http: HttpTestingController;
  const crearUrl = vi.fn<(blob: Blob) => string>();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GestionPedagogiaComponent, HttpClientTestingModule, RouterTestingModule],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    crearUrl.mockReset().mockReturnValue('blob:http://localhost/temporal');
    // jsdom no implementa estas funciones.
    URL.createObjectURL = crearUrl;
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    fixture = TestBed.createComponent(GestionPedagogiaComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('pedagogiaId', 9);
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('descarga el certificado de inscripción cuando llega la respuesta', () => {
    component.descargarCertificadoPedagogia();

    http
      .expectOne((req) => req.url.includes('certificadoinscripcionpedagogia/9'))
      .flush(new Blob(['pdf']));

    expect(crearUrl).toHaveBeenCalledTimes(1);
  });

  it('cancela las descargas de certificados al destruirse el componente', () => {
    component.descargarCertificadoPedagogia();
    component.descargarCertificadoAsistencia();
    const inscripcion = http.expectOne((req) =>
      req.url.includes('certificadoinscripcionpedagogia/9'),
    );
    const asistencia = http.expectOne((req) => req.url.includes('certificadoasistencia/9'));

    fixture.destroy();

    expect(inscripcion.cancelled).toBe(true);
    expect(asistencia.cancelled).toBe(true);
  });
});
