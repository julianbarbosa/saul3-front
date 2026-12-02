import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { CatastroService, Barrio, Comuna } from './catastro.service';

describe('CatastroService', () => {
  const urlBarrios = `${environment.SAUL3_API_URL}/catastro/barrio`;
  const urlComunas = `${environment.SAUL3_API_URL}/catastro/comuna`;

  let servicio: CatastroService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    servicio = TestBed.inject(CatastroService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  describe('getBarrios', () => {
    it('devuelve la lista de barrios cuando la respuesta es exitosa', () => {
      const barrios: Barrio[] = [{ idbarrio: 1, nombre: 'Centro', codigo: '0101' }];
      let resultado: Barrio[] | undefined;

      servicio.getBarrios().subscribe((lista) => (resultado = lista));

      const peticion = httpTesting.expectOne(urlBarrios);
      expect(peticion.request.method).toBe('GET');
      peticion.flush({ success: true, data: barrios });

      expect(resultado).toEqual(barrios);
    });

    it('devuelve una lista vacía cuando el API indica fallo', () => {
      let resultado: Barrio[] | undefined;

      servicio.getBarrios().subscribe((lista) => (resultado = lista));

      httpTesting.expectOne(urlBarrios).flush({ success: false, data: null });

      expect(resultado).toEqual([]);
    });
  });

  describe('getComunas', () => {
    it('devuelve la lista de comunas cuando la respuesta es exitosa', () => {
      const comunas: Comuna[] = [
        { idcomuna: 1, codigo: '01' },
        { idcomuna: 2, codigo: '02' },
      ];
      let resultado: Comuna[] | undefined;

      servicio.getComunas().subscribe((lista) => (resultado = lista));

      const peticion = httpTesting.expectOne(urlComunas);
      expect(peticion.request.method).toBe('GET');
      peticion.flush({ success: true, data: comunas });

      expect(resultado).toEqual(comunas);
    });

    it('devuelve una lista vacía cuando el API indica fallo', () => {
      let resultado: Comuna[] | undefined;

      servicio.getComunas().subscribe((lista) => (resultado = lista));

      httpTesting.expectOne(urlComunas).flush({ success: false, data: null });

      expect(resultado).toEqual([]);
    });

    it('devuelve una lista vacía cuando data no es un arreglo', () => {
      let resultado: Comuna[] | undefined;

      servicio.getComunas().subscribe((lista) => (resultado = lista));

      httpTesting.expectOne(urlComunas).flush({ success: true, data: 'no-es-lista' });

      expect(resultado).toEqual([]);
    });
  });
});
