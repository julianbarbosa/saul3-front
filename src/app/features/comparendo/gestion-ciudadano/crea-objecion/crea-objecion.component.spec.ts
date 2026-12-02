import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import { BusquedaStateService } from 'src/app/core/services/busqueda-state.service';
import { CrearObjecionService } from 'src/app/core/services/crear-objecion.service';
import { CreaObjecionComponent } from './crea-objecion.component';

describe('CreaObjecionComponent', () => {
  let fixture: ComponentFixture<CreaObjecionComponent>;
  let estado: BusquedaStateService;

  const objecionFalso = {
    validarObjecion: vi.fn(),
    guardarObjecion: vi.fn(),
    descargarCertificado: vi.fn(),
  };

  const texto = (): string => fixture.nativeElement.textContent;

  beforeEach(async () => {
    objecionFalso.validarObjecion.mockReset();
    objecionFalso.guardarObjecion.mockReset();

    await TestBed.configureTestingModule({
      imports: [CreaObjecionComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CrearObjecionService, useValue: objecionFalso },
      ],
    }).compileComponents();

    estado = TestBed.inject(BusquedaStateService);
    estado.comparendoId = null;
    estado.identificacion = null;

    fixture = TestBed.createComponent(CreaObjecionComponent);
  });

  it('muestra el error cuando no hay comparendo seleccionado', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    expect(objecionFalso.validarObjecion).not.toHaveBeenCalled();
    expect(texto()).toContain('No se pudo verificar el comparendo');
  });

  it('muestra el formulario cuando llega la validación, sin interacción adicional', async () => {
    const validacion$ = new Subject<unknown>();
    objecionFalso.validarObjecion.mockReturnValue(validacion$);
    estado.comparendoId = 7;

    fixture.detectChanges();
    expect(fixture.componentInstance.cargando()).toBe(true);
    expect(texto()).not.toContain('Solicitud de Objeción');

    validacion$.next({ success: true });
    await fixture.whenStable();

    expect(fixture.componentInstance.cargando()).toBe(false);
    expect(texto()).toContain('Solicitud de Objeción');
  });

  it('muestra el motivo cuando no se puede objetar', async () => {
    const validacion$ = new Subject<unknown>();
    objecionFalso.validarObjecion.mockReturnValue(validacion$);
    estado.comparendoId = 7;
    fixture.detectChanges();

    validacion$.next({ success: false, msg: 'El plazo venció.' });
    await fixture.whenStable();

    expect(texto()).toContain('El plazo venció.');
  });

  it('deja de escuchar la validación al destruirse el componente', () => {
    const validacion$ = new Subject<unknown>();
    objecionFalso.validarObjecion.mockReturnValue(validacion$);
    estado.comparendoId = 7;
    fixture.detectChanges();
    expect(validacion$.observed).toBe(true);

    fixture.destroy();

    expect(validacion$.observed).toBe(false);
  });

  it('deja de escuchar la descarga del certificado al destruirse el componente', () => {
    const descarga$ = new Subject<Blob>();
    objecionFalso.descargarCertificado.mockReturnValue(descarga$);
    fixture.componentInstance.idObjecionCreada.set(3);

    fixture.componentInstance.descargarCertificado();
    expect(descarga$.observed).toBe(true);

    fixture.destroy();

    expect(descarga$.observed).toBe(false);
  });

  it('agrega y elimina archivos sin mutar la lista anterior', () => {
    const componente = fixture.componentInstance;
    const archivo = new File(['x'], 'prueba.pdf', { type: 'application/pdf' });
    const entrada = document.createElement('input');
    Object.defineProperty(entrada, 'files', { value: [archivo] });

    const antes = componente.archivosSeleccionados();
    componente.onFilesChanged({ target: entrada } as unknown as Event);

    expect(componente.archivosSeleccionados()).toEqual([archivo]);
    expect(antes).toEqual([]);

    componente.eliminarArchivo(archivo);
    expect(componente.archivosSeleccionados()).toEqual([]);
  });
});
