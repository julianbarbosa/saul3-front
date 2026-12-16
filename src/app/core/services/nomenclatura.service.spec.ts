import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../../environments/environment';
import { COMPONENTES_DIRECCION_VACIOS } from '../interfaces/nomenclatura.interface';
import { NomenclaturaService } from './nomenclatura.service';

describe('NomenclaturaService', () => {
  let servicio: NomenclaturaService;
  let http: HttpTestingController;
  const base = `${environment.SAUL3_API_URL}/nomenclatura`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(NomenclaturaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('pide los catálogos una sola vez y devuelve solo data', async () => {
    const primera = firstValueFrom(servicio.listarCatalogos());
    const segunda = firstValueFrom(servicio.listarCatalogos());

    const peticion = http.expectOne(`${base}/catalogos-direccion`);
    expect(peticion.request.method).toBe('GET');
    peticion.flush({
      success: true,
      msg: '',
      data: { tipoVia: [{ estandar: 'CL', texto: 'Calle' }] },
    });

    expect((await primera).tipoVia).toEqual([{ estandar: 'CL', texto: 'Calle' }]);
    expect((await segunda).tipoVia).toHaveLength(1);
  });

  it('si los catálogos fallan, los vuelve a pedir en el siguiente intento', async () => {
    const fallida = firstValueFrom(servicio.listarCatalogos());
    http
      .expectOne(`${base}/catalogos-direccion`)
      .flush('error', { status: 500, statusText: 'Error' });
    await expect(fallida).rejects.toBeTruthy();

    const reintento = firstValueFrom(servicio.listarCatalogos());
    http
      .expectOne(`${base}/catalogos-direccion`)
      .flush({ success: true, msg: '', data: { tipoVia: [] } });
    expect((await reintento).tipoVia).toEqual([]);
  });

  it('normalizar envía los componentes por POST', async () => {
    const componentes = {
      ...COMPONENTES_DIRECCION_VACIOS,
      via: 'CL',
      numeroVia: '47',
      numeroCruce: '5',
      placa: '4',
    };
    const respuesta = firstValueFrom(servicio.normalizar(componentes));

    const peticion = http.expectOne(`${base}/direcciones/normalizacion`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual(componentes);
    peticion.flush({ success: true, msg: '', data: { direccion: 'CL 47 5 4', coincidencias: [] } });

    expect((await respuesta).direccion).toBe('CL 47 5 4');
  });

  it('interpretar envía el texto por POST', async () => {
    const respuesta = firstValueFrom(servicio.interpretar('cll 47a oeste # 5c bis-4'));

    const peticion = http.expectOne(`${base}/direcciones/interpretacion`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ texto: 'cll 47a oeste # 5c bis-4' });
    peticion.flush({
      success: true,
      msg: '',
      data: { completa: false, dudas: ['Falta la placa'] },
    });

    expect((await respuesta).dudas).toEqual(['Falta la placa']);
  });
});
