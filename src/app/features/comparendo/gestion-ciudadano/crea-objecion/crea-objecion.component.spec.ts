import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';

import { BusquedaStateService } from 'src/app/core/services/busqueda-state.service';
import { CrearObjecionService } from 'src/app/core/services/crear-objecion.service';
import { CreaObjecionComponent } from './crea-objecion.component';

describe('CreaObjecionComponent carga de archivos', () => {
  let fixture: ComponentFixture<CreaObjecionComponent>;
  let component: CreaObjecionComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreaObjecionComponent],
      providers: [
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: {} },
        { provide: BusquedaStateService, useValue: {} },
        { provide: CrearObjecionService, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CreaObjecionComponent);
    component = fixture.componentInstance;
  });

  function seleccionar(archivos: File[]): void {
    const input = { files: archivos, value: 'seleccionados' } as unknown as HTMLInputElement;
    component.onFilesChanged({ target: input } as unknown as Event);
    expect(input.value).toBe('');
  }

  it('acepta PDF válidos y explica los archivos rechazados', () => {
    const valido = new File(['contenido'], 'prueba.pdf', { type: 'application/pdf' });
    const imagen = new File(['contenido'], 'foto.png', { type: 'image/png' });
    const nombreNoPermitido = new File(['contenido'], 'factura.final.pdf', {
      type: 'application/pdf',
    });
    const mimeIncorrecto = new File(['contenido'], 'documento.pdf', { type: 'text/plain' });
    const vacio = new File([], 'vacio.pdf', { type: 'application/pdf' });

    seleccionar([valido, imagen, nombreNoPermitido, mimeIncorrecto, vacio]);

    expect(component.archivosSeleccionados).toEqual([valido]);
    expect(component.novedadesArchivos).toHaveLength(4);
    expect(component.novedadesArchivos.join(' ')).toContain('foto.png');
    expect(component.novedadesArchivos.join(' ')).toContain('factura.final.pdf');
    expect(component.novedadesArchivos.join(' ')).toContain('documento.pdf');
    expect(component.novedadesArchivos.join(' ')).toContain('vacio.pdf');
  });

  it('rechaza archivos que superen 5 MB y el sexto adjunto', () => {
    const grande = new File(['contenido'], 'grande.pdf', { type: 'application/pdf' });
    Object.defineProperty(grande, 'size', { value: 5 * 1024 * 1024 + 1 });
    seleccionar([grande]);

    expect(component.archivosSeleccionados).toHaveLength(0);
    expect(component.novedadesArchivos[0]).toContain('grande.pdf');
    expect(component.novedadesArchivos[0]).toContain('5 MB');

    const archivos = Array.from({ length: 6 }, (_, index) =>
      new File([String(index)], `prueba-${index}.pdf`, { type: 'application/pdf' }),
    );
    seleccionar(archivos);

    expect(component.archivosSeleccionados).toHaveLength(5);
    expect(component.novedadesArchivos).toEqual([
      'prueba-5.pdf: no se agregó porque el máximo es 5 archivos.',
    ]);
  });
});
