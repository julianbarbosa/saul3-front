import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { environment } from '../../../../environments/environment';
import { RadicarSolicitud } from './radicar-solicitud';

describe('RadicarSolicitud', () => {
  let fixture: ComponentFixture<RadicarSolicitud>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RadicarSolicitud],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(RadicarSolicitud);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${environment.SAUL3_API_URL}/catastro/barrio`).flush({
      success: true,
      message: '',
      data: [{ idbarrio: 10, nombre: 'Granada', codigo: '10' }],
    });
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    http.verify();
  });

  const raiz = (): HTMLElement => fixture.nativeElement as HTMLElement;

  it('muestra los campos de la solicitud', () => {
    const texto = raiz().textContent ?? '';
    expect(texto).toContain('Solicitud de Líneas de Demarcación');
    expect(texto).toContain('Datos del solicitante');
    expect(texto).toContain('Información del predio');
    expect(texto).toContain('Identificación');
    expect(texto).toContain('Tipo de Identificación');
    expect(texto).toContain('Nombre');
    expect(texto).toContain('Apellido');
    expect(texto).toContain('Correo electrónico');
    expect(texto).toContain('Teléfono');
    expect(texto).toContain('Seleccione la Zona del Predio:');
    expect(texto).toContain('Número Predial Nacional');
    expect(texto).toContain('Matrícula');
    expect(texto).toContain('Barrio');
    expect(texto).toContain('Granada');
    expect(texto).not.toContain('Archivos Seleccionados');
    expect(texto).toContain('Guardar');
    expect(texto).toContain('Cancelar');
    expect((raiz().querySelector('#solicitud-zona-urbana') as HTMLInputElement).checked).toBe(true);
    expect(fixture.componentInstance.formulario.controls.matricula.value).toBe('370-');
  });

  it('avisa si el correo no tiene formato de email', () => {
    const componente = fixture.componentInstance;
    componente.actualizar('correo', 'sin-arroba');
    componente.marcarCorreo();
    fixture.detectChanges();

    expect(raiz().textContent).toContain('Ingrese un correo electrónico válido.');
  });

  it('acepta un correo con formato válido', () => {
    const componente = fixture.componentInstance;
    componente.actualizar('correo', 'ana@cali.gov.co');
    componente.marcarCorreo();
    fixture.detectChanges();

    expect(raiz().textContent).not.toContain('Ingrese un correo electrónico válido.');
  });

  it('exige la identificación al crear la petición', async () => {
    raiz().querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(raiz().textContent).toContain('El tipo de identificación es obligatorio');
    expect(raiz().textContent).toContain('La identificación es obligatoria');
    expect(raiz().textContent).toContain('El nombre es obligatorio');
    expect(raiz().textContent).toContain('Ingrese el Número Predial Nacional.');
  });

});
