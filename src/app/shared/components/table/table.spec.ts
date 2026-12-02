import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { Table } from './table';

describe('Table', () => {
  let component: Table;
  let fixture: ComponentFixture<Table>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Table],
    }).compileComponents();

    fixture = TestBed.createComponent(Table);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('se crea', () => {
    expect(component).toBeTruthy();
  });

  it('muestra un input por cada filtro de texto', async () => {
    // setInput (no asignar la propiedad): así Angular corre ngOnChanges y una sola detección de cambios.
    fixture.componentRef.setInput('filters', [{ campo: 'nombre', label: 'Nombre', tipo: 'input', value: '' }]);
    fixture.detectChanges();
    await fixture.whenStable();

    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement | null;
    expect(input).toBeTruthy();
    expect(input?.getAttribute('placeholder')).toBe('Nombre');
  });

  it('muestra filtros de entrada sobre los encabezados indicados', async () => {
    fixture.componentRef.setInput('columns', [
      { label: 'Identificación', campo: 'identificacion', filtroEntrada: true, filtroInputmode: 'numeric' },
      { label: 'Nombre Infractor', campo: 'nombreInfractor', filtroEntrada: true },
      { label: 'Contacto', campo: 'contacto' },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();

    const filaFiltros = fixture.nativeElement.querySelector(
      'thead tr.fila-filtros-columnas',
    ) as HTMLTableRowElement | null;
    const inputs = Array.from(
      fixture.nativeElement.querySelectorAll(
        'thead tr.fila-filtros-columnas input',
      ) as NodeListOf<HTMLInputElement>,
    );

    expect(filaFiltros?.nextElementSibling?.querySelectorAll('th')).toHaveLength(3);
    expect(inputs).toHaveLength(2);
    expect(inputs[0]?.getAttribute('aria-label')).toBe('Filtrar por Identificación');
    expect(inputs[0]?.getAttribute('inputmode')).toBe('numeric');
    expect(inputs[1]?.getAttribute('aria-label')).toBe('Filtrar por Nombre Infractor');
  });

  it('emite filtersChange con el mapa de filtros superiores', () => {
    const emitSpy = vi.spyOn(component.filtersChange, 'emit');
    fixture.componentRef.setInput('filters', [
      {
        campo: 'subgrupoId',
        label: 'Subgrupo',
        tipo: 'select',
        value: 1,
        options: [{ label: 'Herbicida', value: 1 }],
      },
      {
        campo: 'funcionEspecificaId',
        label: 'Función',
        tipo: 'select',
        value: '',
        options: [],
      },
    ]);

    component.onSelectFilterChange();

    expect(emitSpy).toHaveBeenCalledWith({
      filter: { subgrupoId: '1' },
      page: 1,
      pageSize: component.pageSize(),
    });
  });

  it('emite filtersChange de un input 2 segundos después de la última tecla', () => {
    vi.useFakeTimers();
    try {
      const emitSpy = vi.spyOn(component.filtersChange, 'emit');
      const filtros = [{ campo: 'nombreComercial', label: 'Nombre', tipo: 'input', value: 'AB' }];
      fixture.componentRef.setInput('filters', filtros);

      component.onInputFilterChange();
      filtros[0]!.value = 'ABC';
      component.onInputFilterChange();

      vi.advanceTimersByTime(1999);
      expect(emitSpy).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1);
      expect(emitSpy).toHaveBeenCalledTimes(1);
      expect(emitSpy).toHaveBeenCalledWith({
        filter: { nombreComercial: 'ABC' },
        page: 1,
        pageSize: component.pageSize(),
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('ordenarPor alterna ASC/DESC en la misma columna y vuelve a ASC al cambiar', () => {
    const emitSpy = vi.spyOn(component.sortChange, 'emit');
    const id = { label: 'No', campo: 'idvisita', sortable: true };
    const dir = { label: 'Dirección', campo: 'direccion', sortable: true };

    component.ordenarPor(id);
    component.ordenarPor(id);
    component.ordenarPor(dir);
    component.ordenarPor({ label: 'Sin orden', campo: 'x' });

    expect(emitSpy.mock.calls.map((c) => c[0])).toEqual([
      { campo: 'idvisita', direccion: 'ASC' },
      { campo: 'idvisita', direccion: 'DESC' },
      { campo: 'direccion', direccion: 'ASC' },
    ]);
    expect(component.indicadorOrden(dir)).toBe('▲');
    expect(component.indicadorOrden(id)).toBe('↕');
  });

  it('claseFila usa rowClass si viene', () => {
    expect(component.claseFila({ id: 1 })).toBeNull();
    fixture.componentRef.setInput('rowClass', (row: { id: number }) =>
      row.id === 1 ? 'table-danger' : null,
    );
    expect(component.claseFila({ id: 1 })).toBe('table-danger');
  });

  describe('paginación (page y pageSize son model)', () => {
    it('cambiarPagina emite pageChange y luego filtersChange con la página nueva', () => {
      fixture.componentRef.setInput('total', 50);
      const orden: string[] = [];
      component.page.subscribe((pagina) => orden.push(`pageChange:${pagina}`));
      vi.spyOn(component.filtersChange, 'emit').mockImplementation((e) =>
        orden.push(`filtersChange:${e.page}`),
      );

      component.cambiarPagina(3);

      expect(component.page()).toBe(3);
      expect(orden).toEqual(['pageChange:3', 'filtersChange:3']);
    });

    it('no emite nada si la página pedida es la actual o está fuera de rango', () => {
      fixture.componentRef.setInput('total', 50);
      const emitidos: unknown[] = [];
      component.page.subscribe((pagina) => emitidos.push(pagina));

      component.cambiarPagina(1);
      component.cambiarPagina(0);
      component.cambiarPagina(99);

      expect(emitidos).toEqual([]);
    });

    it('al cambiar el tamaño emite pageSizeChange, vuelve a la página 1 y emite filtersChange', () => {
      fixture.componentRef.setInput('total', 100);
      component.cambiarPagina(2);
      const orden: string[] = [];
      component.pageSize.subscribe((tamano) => orden.push(`pageSizeChange:${tamano}`));
      component.page.subscribe((pagina) => orden.push(`pageChange:${pagina}`));
      vi.spyOn(component.filtersChange, 'emit').mockImplementation((e) =>
        orden.push(`filtersChange:${e.page}/${e.pageSize}`),
      );

      component.onCambiarLimite(20);

      expect(component.pageSize()).toBe(20);
      expect(component.page()).toBe(1);
      expect(orden).toEqual(['pageSizeChange:20', 'pageChange:1', 'filtersChange:1/20']);
    });

    it('calcula las páginas visibles alrededor de la actual', () => {
      fixture.componentRef.setInput('total', 100);
      fixture.componentRef.setInput('pageSize', 10);
      fixture.componentRef.setInput('page', 5);

      expect(component.totalPaginas()).toBe(10);
      expect(component.paginas()).toEqual([3, 4, 5, 6, 7]);
    });

    it('el filtro de columna vuelve a la página 1 y emite el filtro, la página y el estado completo', () => {
      fixture.componentRef.setInput('total', 50);
      component.cambiarPagina(3);
      const orden: string[] = [];
      component.filtroColumna.subscribe((e) => orden.push(`filtroColumna:${e.campo}`));
      component.page.subscribe((pagina) => orden.push(`pageChange:${pagina}`));
      vi.spyOn(component.filtersChange, 'emit').mockImplementation((e) =>
        orden.push(`filtersChange:${e.page}`),
      );

      component.onFiltroColumna('nombre', 'ana');

      expect(orden).toEqual(['filtroColumna:nombre', 'pageChange:1', 'filtersChange:1']);
    });
  });

  it('compara valores de select como string y number', () => {
    expect(component.compareFilterValues('1', 1)).toBe(true);
    expect(component.compareFilterValues('', 1)).toBe(false);
    expect(component.compareFilterValues('', '')).toBe(true);
  });

  describe('filtro por columna con embudo (KIT UI SAUL3)', () => {
    const columnas = [
      { label: 'Dirección', campo: 'direccion', sortable: true },
      { label: 'Revisor', campo: 'supervisor', campoConsulta: 'revisor', sortable: true },
      { label: 'Fecha', campo: 'fecha', activateFilter: false },
    ];

    beforeEach(async () => {
      fixture.componentRef.setInput('columns', columnas);
      fixture.componentRef.setInput('data', [{ id: 1, direccion: 'calle 1', supervisor: 'Ana' }]);
      fixture.componentRef.setInput('total', 30);
      fixture.detectChanges();
      await fixture.whenStable();
    });

    afterEach(() => vi.useRealTimers());

    it('muestra embudo y orden solo donde corresponde', () => {
      const raiz = fixture.nativeElement as HTMLElement;
      expect(raiz.querySelectorAll('.icono-filtro')).toHaveLength(2);
      expect(raiz.querySelectorAll('.icono-orden')).toHaveLength(2);
      expect(raiz.querySelectorAll('input.filtro-columna, select.filtro-columna')).toHaveLength(0);
    });

    it('usa campoConsulta para filtrar y ordenar (Revisor → revisor)', () => {
      const filtros = vi.spyOn(component.filtersChange, 'emit');
      const orden = vi.spyOn(component.sortChange, 'emit');
      component.aplicarFiltroColumnaYa(columnas[1], ' Ana ');
      expect(filtros).toHaveBeenLastCalledWith({ filter: { revisor: 'Ana' }, page: 1, pageSize: 10 });
      component.ordenarPor(columnas[1]);
      component.ordenarPor(columnas[1]);
      expect(orden).toHaveBeenLastCalledWith({ campo: 'revisor', direccion: 'DESC' });
      expect(component.ariaOrden(columnas[1])).toBe('descending');
    });

    it('el texto se aplica tras la pausa, una sola vez', () => {
      vi.useFakeTimers();
      const filtros = vi.spyOn(component.filtersChange, 'emit');
      component.programarFiltroColumna(columnas[0], 'ca');
      component.programarFiltroColumna(columnas[0], 'calle');
      vi.advanceTimersByTime(599);
      expect(filtros).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(filtros).toHaveBeenCalledTimes(1);
      expect(filtros).toHaveBeenLastCalledWith({ filter: { direccion: 'calle' }, page: 1, pageSize: 10 });
      expect(component.filtroActivo(columnas[0])).toBe(true);
      expect(component.cantidadFiltrosColumna).toBe(1);
    });

    it('repinta «Limpiar filtros» cuando el filtro se aplica desde el temporizador (OnPush)', async () => {
      component.programarFiltroColumna(columnas[0], 'calle');
      await new Promise((resolver) => setTimeout(resolver, 700));
      await fixture.whenStable();

      const boton = (fixture.nativeElement as HTMLElement).querySelector('.limpiar-filtros');
      expect(boton?.textContent).toContain('Limpiar filtros (1)');
    });

    it('marca la casilla de la fila y avisa la selección sin mutar el conjunto anterior', async () => {
      fixture.componentRef.setInput('showCheckboxes', true);
      await fixture.whenStable();
      const seleccion: string[][] = [];
      component.selectionChange.subscribe((ids) => seleccion.push(ids));

      component.onRowCheckboxChange({ id: 1 }, true);
      await fixture.whenStable();

      const casilla = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
        'tbody input[type="checkbox"]',
      );
      expect(casilla?.checked).toBe(true);
      expect(component.hayFilasSeleccionadas).toBe(true);
      expect(seleccion).toEqual([['1']]);

      component.clearRowSelection();
      await fixture.whenStable();
      expect(casilla?.checked).toBe(false);
      expect(seleccion).toEqual([['1'], []]);
    });

    it('no vuelve a consultar si el valor no cambió', () => {
      component.aplicarFiltroColumnaYa(columnas[0], 'calle');
      const filtros = vi.spyOn(component.filtersChange, 'emit');
      component.aplicarFiltroColumnaYa(columnas[0], 'calle ');
      expect(filtros).not.toHaveBeenCalled();
    });

    it('Limpiar filtros vuelve a la página 1 sin filtros', () => {
      component.aplicarFiltroColumnaYa(columnas[0], 'calle');
      component.page.set(3);
      const filtros = vi.spyOn(component.filtersChange, 'emit');
      component.clearColumnFilters();
      expect(filtros).toHaveBeenLastCalledWith({ filter: {}, page: 1, pageSize: 10 });
      expect(component.cantidadFiltrosColumna).toBe(0);
    });
  });
});
