import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';

import { AdjuntoVisita } from '../../../../core/interfaces/visita.interface';
import { VisitaService } from '../../../../core/services/visita.service';
import { mensajeErrorVisitaBlob as mensajeDeError } from '../../utils/mensaje-error-visita';
import { AdjuntosVisita, validarAdjunto } from './adjuntos-visita';

describe('AdjuntosVisita', () => {
  let fixture: ComponentFixture<AdjuntosVisita>;
  let component: AdjuntosVisita;
  let servicio: {
    listarAdjuntos: ReturnType<typeof vi.fn>;
    subirAdjunto: ReturnType<typeof vi.fn>;
    eliminarAdjunto: ReturnType<typeof vi.fn>;
    descargarDocumento: ReturnType<typeof vi.fn>;
  };
  const adjunto: AdjuntoVisita = { idVisitaXDocumento: 542, nombreOriginal: 'frente.jpg', archivo: 'a1.jpg' };

  async function crear(bloqueado = false): Promise<void> {
    servicio = {
      listarAdjuntos: vi.fn(() => of([adjunto])),
      subirAdjunto: vi.fn(() => of({ success: true })),
      eliminarAdjunto: vi.fn(() => of({ success: true })),
      descargarDocumento: vi.fn(() => of(new Blob(['x']))),
    };
    await TestBed.configureTestingModule({
      imports: [AdjuntosVisita],
      providers: [{ provide: VisitaService, useValue: servicio }],
    }).compileComponents();

    fixture = TestBed.createComponent(AdjuntosVisita);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('idVisita', 45);
    fixture.componentRef.setInput('bloqueado', bloqueado);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function seleccionar(archivo: File): void {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input[type="file"]');
    Object.defineProperty(input, 'files', { value: [archivo] });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('lista cada adjunto en una tarjeta con descarga y papelera', async () => {
    await crear();
    const raiz: HTMLElement = fixture.nativeElement;

    expect(servicio.listarAdjuntos).toHaveBeenCalledWith(45);
    expect(raiz.querySelectorAll('.carga-archivo__adjunto-nombre').length).toBe(1);
    expect(raiz.textContent).toContain('frente.jpg');
    expect(raiz.querySelector('[aria-label="Descargar frente.jpg"]')).not.toBeNull();
    expect(raiz.querySelector('[aria-label="Eliminar frente.jpg"]')).not.toBeNull();
    expect(raiz.textContent).not.toContain('Adjunto 542');
  });

  it('sube el archivo al pulsar Cargar archivo y vuelve a consultar la lista', async () => {
    await crear();
    const archivo = new File(['%PDF'], 'acta.pdf', { type: 'application/pdf' });

    seleccionar(archivo);
    expect(servicio.subirAdjunto).not.toHaveBeenCalled();

    const cargar = Array.from(fixture.nativeElement.querySelectorAll('button')).find((boton) =>
      (boton as HTMLButtonElement).textContent?.includes('Cargar archivo'),
    ) as HTMLButtonElement;
    cargar.click();
    await fixture.whenStable();

    expect(servicio.subirAdjunto).toHaveBeenCalledWith(45, archivo);
    expect(servicio.listarAdjuntos).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelectorAll('.carga-archivo__adjunto').length).toBe(1);
    expect(fixture.nativeElement.textContent).not.toContain('acta.pdf');
  });

  it('no sube un formato no permitido y lo indica en la carga de archivo', async () => {
    await crear();

    seleccionar(new File(['x'], 'notas.docx'));
    fixture.detectChanges();

    expect(servicio.subirAdjunto).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Formato de archivo no permitido.');
  });

  it('pide confirmación antes de eliminar', async () => {
    await crear();

    component.confirmarEliminar(adjunto);
    expect(servicio.eliminarAdjunto).not.toHaveBeenCalled();

    component.eliminar();
    expect(servicio.eliminarAdjunto).toHaveBeenCalledWith(45, 542);
  });

  it('en modo observación solo deja descargar', async () => {
    await crear(true);

    expect(fixture.nativeElement.querySelector('input[type="file"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('.carga-archivo__quitar')).toBeNull();
    expect(fixture.nativeElement.querySelector('[aria-label="Descargar frente.jpg"]')).not.toBeNull();
  });
});

describe('validarAdjunto', () => {
  it('acepta PDF, JPG, JPEG y PNG hasta 5 MB', () => {
    for (const nombre of ['a.pdf', 'b.JPG', 'c.jpeg', 'd.png']) {
      expect(validarAdjunto(new File(['x'], nombre))).toBeNull();
    }
  });

  it('rechaza otras extensiones, archivos vacíos y los que superan 5 MB', () => {
    expect(validarAdjunto(new File(['x'], 'virus.exe'))).not.toBeNull();
    expect(validarAdjunto(new File(['x'], 'sin-extension'))).not.toBeNull();
    expect(validarAdjunto(new File([], 'vacio.pdf'))).toBe('El archivo está vacío.');

    const grande = new File(['x'], 'grande.pdf');
    Object.defineProperty(grande, 'size', { value: 5 * 1024 * 1024 + 1 });
    expect(validarAdjunto(grande)).toBe('El archivo supera el tamaño máximo de 5 MB.');
  });
});

describe('mensajeDeError de adjuntos', () => {
  const base = 'No se pudo subir el archivo acta.pdf.';

  it('muestra el motivo que envía saul3', async () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: { success: false, msg: 'No se guardó el archivo: El nombre del archivo contiene más de una extensión.' },
    });
    expect(await mensajeDeError(error, base)).toBe(
      'No se guardó el archivo: El nombre del archivo contiene más de una extensión.',
    );
  });

  it('muestra la validación de Laravel (peso del archivo)', async () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: { message: 'El archivo adjunto pesa más de 5 MB. Redúzcalo e intente de nuevo.' },
    });
    expect(await mensajeDeError(error, base)).toBe('El archivo adjunto pesa más de 5 MB. Redúzcalo e intente de nuevo.');
  });

  it('lee el motivo cuando la descarga devuelve el error como Blob', async () => {
    const cuerpo = new Blob([JSON.stringify({ success: false, msg: 'Archivo no encontrado.' })], {
      type: 'application/json',
    });
    const error = new HttpErrorResponse({ status: 404, error: cuerpo });
    expect(await mensajeDeError(error, 'No se pudo descargar el archivo.')).toBe('Archivo no encontrado.');
  });

  it('explica la falta de conexión y el archivo demasiado grande para el servidor', async () => {
    expect(await mensajeDeError(new HttpErrorResponse({ status: 0 }), base)).toContain(
      'No hay conexión con el servidor',
    );
    expect(await mensajeDeError(new HttpErrorResponse({ status: 413 }), base)).toContain('El tamaño máximo es 5 MB');
  });

  it('no muestra el «Server Error» en inglés de Laravel', async () => {
    const error = new HttpErrorResponse({ status: 500, error: { message: 'Server Error' } });
    expect(await mensajeDeError(error, base)).toBe(
      `${base} Intente de nuevo; si sigue fallando, informe al administrador.`,
    );
  });
});

describe('AdjuntosVisita: mensajes de error en pantalla', () => {
  it('si saul3 rechaza el adjunto, el modal muestra el motivo', async () => {
    const servicio = {
      listarAdjuntos: vi.fn(() => of([])),
      subirAdjunto: vi.fn(() =>
        throwError(
          () =>
            new HttpErrorResponse({
              status: 422,
              error: { success: false, msg: 'No se guardó el archivo: Tipo de archivo no permitido: gif' },
            }),
        ),
      ),
      eliminarAdjunto: vi.fn(),
      descargarDocumento: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [AdjuntosVisita],
      providers: [{ provide: VisitaService, useValue: servicio }],
    }).compileComponents();
    const fixture = TestBed.createComponent(AdjuntosVisita);
    fixture.componentRef.setInput('idVisita', 45);
    fixture.detectChanges();

    await expect(fixture.componentInstance.subir([new File(['x'], 'acta.pdf')])).rejects.toBe(
      'No se guardó el archivo: Tipo de archivo no permitido: gif',
    );
  });

  it('si no se puede eliminar, dice por qué', async () => {
    const servicio = {
      listarAdjuntos: vi.fn(() => of([])),
      subirAdjunto: vi.fn(),
      eliminarAdjunto: vi.fn(() =>
        throwError(
          () => new HttpErrorResponse({ status: 422, error: { success: false, msg: 'Error. La visita no se puede modificar.' } }),
        ),
      ),
      descargarDocumento: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [AdjuntosVisita],
      providers: [{ provide: VisitaService, useValue: servicio }],
    }).compileComponents();
    const fixture = TestBed.createComponent(AdjuntosVisita);
    fixture.componentRef.setInput('idVisita', 45);
    fixture.detectChanges();

    fixture.componentInstance.confirmarEliminar({ idVisitaXDocumento: 542, nombreOriginal: 'frente.jpg', archivo: 'a1.jpg' });
    fixture.componentInstance.eliminar();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));

    expect(fixture.componentInstance.mensajeError()).toBe('Error. La visita no se puede modificar.');
  });
});
