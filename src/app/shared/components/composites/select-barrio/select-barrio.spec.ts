import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { environment } from '../../../../../environments/environment';
import { SelectBarrio } from './select-barrio';

describe('SelectBarrio', () => {
  let fixture: ComponentFixture<SelectBarrio>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectBarrio],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectBarrio);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${environment.SAUL3_API_URL}/catastro/barrio`).flush({
      success: true,
      message: '',
      data: [
        { idbarrio: 2, nombre: 'San Antonio', codigo: '02' },
        { idbarrio: 1, nombre: 'El Peñón', codigo: '01' },
      ],
    });
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
  });

  it('carga los barrios de catastro ordenados por nombre', () => {
    const opciones = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('option'),
    ).map((opcion) => opcion.textContent?.trim());

    expect(opciones).toContain('El Peñón');
    expect(opciones).toContain('San Antonio');
    expect(opciones.indexOf('El Peñón')).toBeLessThan(opciones.indexOf('San Antonio'));
  });
});
