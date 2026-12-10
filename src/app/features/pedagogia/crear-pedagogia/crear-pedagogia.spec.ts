import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { PedagogiaService } from '../../../core/services/pedagogia.service';
import { CrearPedagogia } from './crear-pedagogia';

describe('CrearPedagogia', () => {
  let fixture: ComponentFixture<CrearPedagogia>;
  let listarComportamientosContrarios: ReturnType<typeof vi.fn>;
  let crearPedagogia: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    listarComportamientosContrarios = vi.fn().mockReturnValue(
      of([
        { id: 459, descripcion: 'Acuerdo de Pago' },
        { id: 199, descripcion: 'Art. 88 Servicio de baño' },
      ]),
    );
    crearPedagogia = vi
      .fn()
      .mockReturnValue(
        of({ success: true, message: 'Pedagogía creada correctamente.', data: null }),
      );

    await TestBed.configureTestingModule({
      imports: [CrearPedagogia],
      providers: [
        provideRouter([]),
        {
          provide: PedagogiaService,
          useValue: { listarComportamientosContrarios, crearPedagogia },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CrearPedagogia);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('filtra comportamientos desde el filtro de columna de la tabla', () => {
    const componente = fixture.componentInstance;
    const raiz = fixture.nativeElement as HTMLElement;

    expect(listarComportamientosContrarios).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.textContent).toContain('Acuerdo de Pago');
    expect(fixture.nativeElement.textContent).toContain('Art. 88 Servicio de baño');
    expect(
      raiz.querySelector('button[aria-label="Filtrar por Comportamiento contrario"]'),
    ).not.toBeNull();
    expect(componente.columnas()[1].options).toEqual([
      { label: 'Acuerdo de Pago', value: 'Acuerdo de Pago' },
      { label: 'Art. 88 Servicio de baño', value: 'Art. 88 Servicio de baño' },
    ]);

    componente.onPaginacion({
      filter: { descripcion: 'Art. 88 Servicio de baño' },
      page: 1,
      pageSize: 10,
    });
    fixture.detectChanges();

    expect(componente.totalFiltrado()).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Art. 88 Servicio de baño');
    expect(fixture.nativeElement.textContent).not.toContain('Acuerdo de Pago');
  });

  it('crea pedagogía con los comportamientos seleccionados', () => {
    const componente = fixture.componentInstance;
    componente.formulario.setValue({
      nombre: 'Pedagogía sobre convivencia ciudadana',
      descripcion: 'Actividad para fortalecer la convivencia.',
      tipo: 'Pedagogía',
    });
    componente.seleccionados.set(new Set([459, 199]));

    componente.guardar();

    expect(crearPedagogia).toHaveBeenCalledWith({
      tipo: 'Pedagogía',
      nombre: 'Pedagogía sobre convivencia ciudadana',
      descripcion: 'Actividad para fortalecer la convivencia.',
      comportamientosIds: [459, 199],
    });
    expect(componente.resultado()?.tipo).toBe('exito');
  });

  it('no envía el formulario cuando faltan datos obligatorios', () => {
    fixture.componentInstance.guardar();

    expect(crearPedagogia).not.toHaveBeenCalled();
    expect(fixture.componentInstance.formularioEnviado()).toBe(true);
  });

  it('usa los controles compartidos y conserva la asociación de sus etiquetas', () => {
    const raiz = fixture.nativeElement as HTMLElement;

    expect(raiz.querySelector('form')?.closest('.card')).toBeNull();
    expect(raiz.querySelector('app-page-header')).not.toBeNull();
    expect(raiz.querySelector('app-input-text input#pedagogia-nombre')).not.toBeNull();
    expect(raiz.querySelector('app-textarea textarea#pedagogia-descripcion')).not.toBeNull();
    expect(raiz.querySelector('app-select button#pedagogia-tipo')).not.toBeNull();
    expect(raiz.querySelector('app-button button[type="submit"]')).not.toBeNull();
    expect(raiz.querySelector('app-etiqueta')).not.toBeNull();
    expect(raiz.querySelector('label[for="pedagogia-nombre"]')?.getAttribute('for')).toBe(
      'pedagogia-nombre',
    );
  });

  it('pagina los comportamientos al cambiar de página en la tabla', () => {
    const componente = fixture.componentInstance;
    const comportamientos = Array.from({ length: 21 }, (_, index) => ({
      id: index + 1,
      descripcion: `Regla ${index + 1}`,
    }));
    componente.comportamientos.set(comportamientos);
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelectorAll('tbody tr')).toHaveLength(10);
    expect(raiz.querySelector('tbody tr td:nth-child(2)')?.textContent?.trim()).toBe('Regla 1');

    const siguiente = raiz.querySelector(
      'button[aria-label="Página siguiente"]',
    ) as HTMLButtonElement;
    siguiente.click();
    fixture.detectChanges();

    expect(componente.page).toBe(2);
    expect(raiz.querySelectorAll('tbody tr')).toHaveLength(10);
    expect(raiz.querySelector('tbody tr td:nth-child(2)')?.textContent?.trim()).toBe('Regla 11');
    expect(raiz.textContent).toContain('Página 2 de 3');
  });

  it('envía los valores introducidos en los controles compartidos', () => {
    const raiz = fixture.nativeElement as HTMLElement;
    const nombre = raiz.querySelector('input#pedagogia-nombre') as HTMLInputElement;
    const descripcion = raiz.querySelector('textarea#pedagogia-descripcion') as HTMLTextAreaElement;
    const tipo = raiz.querySelector('app-select select') as HTMLSelectElement;

    nombre.value = 'Pedagogía sobre convivencia';
    nombre.dispatchEvent(new Event('input'));
    descripcion.value = 'Actividad para fortalecer la convivencia.';
    descripcion.dispatchEvent(new Event('input'));
    descripcion.dispatchEvent(new Event('blur'));
    tipo.value = 'Pedagogía';
    tipo.dispatchEvent(new Event('change'));

    fixture.componentInstance.seleccionados.set(new Set([459]));
    fixture.componentInstance.guardar();

    expect(crearPedagogia).toHaveBeenCalledWith({
      tipo: 'Pedagogía',
      nombre: 'Pedagogía sobre convivencia',
      descripcion: 'Actividad para fortalecer la convivencia.',
      comportamientosIds: [459],
    });
  });
});
