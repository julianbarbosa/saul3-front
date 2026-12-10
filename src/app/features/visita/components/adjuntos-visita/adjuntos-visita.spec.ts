import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AdjuntoVisita } from '../../../../core/interfaces/visita.interface';
import { VisitaService } from '../../../../core/services/visita.service';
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
  }

  it('lista los adjuntos como en SAUL: «Adjunto {id} - {nombre}»', async () => {
    await crear();

    expect(servicio.listarAdjuntos).toHaveBeenCalledWith(45);
    expect(fixture.nativeElement.textContent).toContain('Adjunto 542 - frente.jpg');
    expect(fixture.nativeElement.textContent).toContain('Descargar');
    expect(fixture.nativeElement.textContent).toContain('Eliminar');
  });

  it('sube el archivo elegido y vuelve a consultar la lista', async () => {
    await crear();
    const archivo = new File(['%PDF'], 'acta.pdf', { type: 'application/pdf' });

    seleccionar(archivo);

    expect(servicio.subirAdjunto).toHaveBeenCalledWith(45, archivo);
    expect(servicio.listarAdjuntos).toHaveBeenCalledTimes(2);
  });

  it('no sube un formato no permitido y muestra el mensaje en el modal', async () => {
    await crear();

    seleccionar(new File(['x'], 'notas.docx'));
    fixture.detectChanges();

    expect(servicio.subirAdjunto).not.toHaveBeenCalled();
    const modal: HTMLElement = fixture.nativeElement.querySelector('app-modal-mensaje .modal-text-govco');
    expect(modal.textContent).toContain('Solo se permiten archivos PDF, JPG, JPEG o PNG.');
  });

  it('el botón «Seleccionar archivo» abre el selector oculto', async () => {
    await crear();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input[type="file"]');
    const abrir = vi.spyOn(input, 'click');

    const botones: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('app-button button'));
    botones.find((boton) => boton.textContent?.includes('Seleccionar archivo'))?.click();

    expect(abrir).toHaveBeenCalled();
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
    expect(fixture.nativeElement.textContent).not.toContain('Eliminar');
    expect(fixture.nativeElement.textContent).toContain('Descargar');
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
