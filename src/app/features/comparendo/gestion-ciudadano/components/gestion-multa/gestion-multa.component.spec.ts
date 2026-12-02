import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GestionMultaComponent } from './gestion-multa.component';

describe('GestionMultaComponent', () => {
  let component: GestionMultaComponent;
  let fixture: ComponentFixture<GestionMultaComponent>;
  let http: HttpTestingController;
  const crearUrl = vi.fn<(blob: Blob) => string>();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GestionMultaComponent, HttpClientTestingModule],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    crearUrl.mockReset().mockReturnValue('blob:http://localhost/temporal');
    // jsdom no implementa estas funciones.
    URL.createObjectURL = crearUrl;
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    fixture = TestBed.createComponent(GestionMultaComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('comparendoId', 1);
    fixture.componentRef.setInput('numeroIdentificacion', '123456789');
    fixture.componentRef.setInput('valorBase', 100000);
    fixture.componentRef.setInput('fechaProntoPago', '2026-12-31');
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('descarga el recibo cuando llega la respuesta', () => {
    component.generarRecibo();

    http
      .expectOne((req) => req.url.includes('crearrecibosidcomparendo/1/123456789'))
      .flush(new Blob(['pdf']));

    expect(crearUrl).toHaveBeenCalledTimes(1);
  });

  it('deja terminar la petición del recibo pero no descarga si el componente ya se destruyó', () => {
    component.generarRecibo();
    const peticion = http.expectOne((req) => req.url.includes('crearrecibosidcomparendo'));

    fixture.destroy();

    expect(peticion.cancelled).toBe(false);
    peticion.flush(new Blob(['pdf']));
    expect(crearUrl).not.toHaveBeenCalled();
  });

  it('cancela la descarga del certificado de objeción al destruirse el componente', () => {
    fixture.componentRef.setInput('objecionId', 5);
    component.descargarCertificadoObjecion();
    const peticion = http.expectOne((req) => req.url.includes('certificadoobjecion/5'));

    fixture.destroy();

    expect(peticion.cancelled).toBe(true);
  });
});
