import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { PermisosService } from '../../../core/services/permisos.service';
import { PedagogiaService } from '../../../core/services/pedagogia.service';
import { ListarPedagogia } from './listar-pedagogia';

describe('ListarPedagogia', () => {
  let fixture: ComponentFixture<ListarPedagogia>;
  let listarPedagogias: ReturnType<typeof vi.fn>;
  let obtenerPedagogiaParaEdicion: ReturnType<typeof vi.fn>;
  let listarComportamientosContrarios: ReturnType<typeof vi.fn>;
  let actualizarPedagogia: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    listarPedagogias = vi.fn().mockReturnValue(
      of({
        success: true,
        msg: 'Listado de pedagogías consultado exitosamente.',
        data: [
          {
            id: 4,
            tipo: 'Pedagogía',
            nombre: 'Pedagogía Ambiental',
            descripcion: 'Estudio de comportamientos de medio ambiente.',
            created_at: '2020-04-23 22:31:35',
            updated_at: '2020-04-23 22:31:35',
            comportamientosIds: [77, 240],
          },
        ],
        totalItems: 1,
        currentPage: 1,
        numPerPage: 15,
        totalPages: 1,
      }),
    );
    listarComportamientosContrarios = vi.fn().mockReturnValue(
      of([
        { id: 2, descripcion: 'Comportamiento 2' },
        { id: 5, descripcion: 'Comportamiento 5' },
        { id: 8, descripcion: 'Comportamiento 8' },
      ]),
    );
    obtenerPedagogiaParaEdicion = vi.fn().mockReturnValue(
      of({
        success: true,
        msg: 'Pedagogía consultada exitosamente.',
        data: {
          id: 4,
          tipo: 'Pedagogía',
          nombre: 'Nombre del detalle',
          descripcion: 'Descripción desde el detalle.',
          comportamientosIds: [2, 5, 8],
          created_at: '2020-04-23 22:31:35',
          updated_at: null,
        },
      }),
    );
    actualizarPedagogia = vi
      .fn()
      .mockReturnValue(of({ success: true, msg: 'Pedagogía actualizada.' }));

    await TestBed.configureTestingModule({
      imports: [ListarPedagogia],
      providers: [
        provideRouter([]),
        {
          provide: PedagogiaService,
          useValue: {
            listarPedagogias,
            obtenerPedagogiaParaEdicion,
            listarComportamientosContrarios,
            actualizarPedagogia,
          },
        },
        {
          provide: PermisosService,
          useValue: { tiene: vi.fn().mockReturnValue(true) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ListarPedagogia);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('muestra los campos del catálogo de pedagogías', () => {
    const texto = (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
    const encabezados = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('th'),
    ).map((encabezado) => encabezado.textContent?.trim());

    expect(listarPedagogias).toHaveBeenCalledOnce();
    expect(texto).toContain('Pedagogía Ambiental');
    expect(texto).toContain('Estudio de comportamientos de medio ambiente.');
    expect(texto).toContain('2020-04-23 22:31:35');
    expect(encabezados).not.toContain('Id');
    expect(fixture.nativeElement.querySelector('app-table')).not.toBeNull();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('button[title="Editar pedagogía"]'),
    ).not.toBeNull();
  });

  it('ordena por fecha de creación ascendente antes de paginar', () => {
    const base = fixture.componentInstance.filas()[0];
    expect(base).toBeDefined();
    fixture.componentInstance.filas.set([
      { ...base!, id: 1, nombre: 'Más reciente', created_at: '2022-01-01 00:00:00' },
      { ...base!, id: 2, nombre: 'Más antigua', created_at: '2020-01-01 00:00:00' },
      { ...base!, id: 3, nombre: 'Intermedia', created_at: '2021-01-01 00:00:00' },
    ]);
    fixture.componentInstance.pageSize = 2;

    expect(fixture.componentInstance.filasPagina().map((fila) => fila.nombre)).toEqual([
      'Más antigua',
      'Intermedia',
    ]);
    fixture.componentInstance.onPaginacion({ page: 2, pageSize: 2 });
    expect(fixture.componentInstance.filasPagina().map((fila) => fila.nombre)).toEqual([
      'Más reciente',
    ]);
  });

  it('edita los datos y asociaciones de comportamientos de la pedagogía seleccionada', () => {
    const editar = (fixture.nativeElement as HTMLElement).querySelector(
      'button[title="Editar pedagogía"]',
    ) as HTMLButtonElement;
    editar.click();
    fixture.detectChanges();

    expect(obtenerPedagogiaParaEdicion).toHaveBeenCalledWith(4);
    expect(listarComportamientosContrarios).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.modalEdicionAbierto()).toBe(true);
    expect(fixture.componentInstance.formularioEdicion.getRawValue()).toEqual({
      nombre: 'Nombre del detalle',
      descripcion: 'Descripción desde el detalle.',
      tipo: 'Pedagogía',
    });
    expect(fixture.componentInstance.seleccionados()).toEqual(new Set([2, 5, 8]));

    fixture.componentInstance.formularioEdicion.setValue({
      nombre: 'Pedagogía Ambiental actualizada',
      descripcion: 'Nueva descripción.',
      tipo: 'Actividad Comunitaria',
    });
    fixture.componentInstance.guardarEdicion();

    expect(actualizarPedagogia).toHaveBeenCalledWith(4, {
      tipo: 'Actividad Comunitaria',
      nombre: 'Pedagogía Ambiental actualizada',
      descripcion: 'Nueva descripción.',
      comportamientosIds: [2, 5, 8],
    });
    expect(listarPedagogias).toHaveBeenCalledTimes(2);
    expect(fixture.componentInstance.resultado()?.tipo).toBe('exito');
  });
});
