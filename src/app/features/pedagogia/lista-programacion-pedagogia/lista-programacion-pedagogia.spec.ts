import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { RouterLink, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { PedagogiaService } from '../../../core/services/pedagogia.service';
import { ListaProgramacionPedagogia } from './lista-programacion-pedagogia';

describe('ListaProgramacionPedagogia', () => {
  let fixture: ComponentFixture<ListaProgramacionPedagogia>;
  let listarProgramacionesPedagogia: ReturnType<typeof vi.fn>;
  let datosInicialesProgramacionPedagogia: ReturnType<typeof vi.fn>;
  let obtenerDetalleProgramacionPedagogia: ReturnType<typeof vi.fn>;
  let actualizarProgramacionPedagogia: ReturnType<typeof vi.fn>;
  let listarComparendosDisponibles: ReturnType<typeof vi.fn>;
  let inscribirPedagogia: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    listarProgramacionesPedagogia = vi.fn().mockReturnValue(
      of({
        success: true,
        message: 'OK',
        data: [
          {
            id: 4388,
            fecha: '2026-12-10',
            hora: '08:00:00',
            cupo: 10,
            cupoUsado: 0,
            nombre:
              'PROGRAMA COMUNITARIO CULTURA CIUDADANA; Y CONVIVENCIA EN LOS SISTEMAS DE TRANSPORTE MASIVO',
            lugar: 'Control a Construcciones HOLA',
            createdAt: '2026-11-24 22:04:21',
            usuario: 'Pedro A Perez Muriel A',
          },
        ],
      }),
    );
    datosInicialesProgramacionPedagogia = vi.fn().mockReturnValue(
      of({
        success: true,
        data: {
          capacitadores: [{ id: 7903, nombre: 'Pedro A Perez Muriel A' }],
          pedagogias: [{ id: 1, nombre: 'Pedagogía Riñas', tipo: 'Pedagogía', descripcion: '' }],
          fechas: [{ fecha: '2026-12-10' }],
        },
      }),
    );
    obtenerDetalleProgramacionPedagogia = vi.fn().mockReturnValue(
      of({
        success: true,
        data: {
          id: 4388,
          pedagogia: { id: 1 },
          responsable: { id: 7903 },
          duracion: 60,
          fechaCita: { fecha: '2026-12-10' },
          fechaInicialISO: '2026-12-10T08:00:00-05:00',
          fecha: '2026-12-10',
          hora: '08:00:00',
          cupo: 10,
          modalidad: 'Presencial',
          lugar: 'Control a Construcciones HOLA',
          observaciones: 'Llevar documento de identidad',
        },
      }),
    );
    actualizarProgramacionPedagogia = vi
      .fn()
      .mockReturnValue(of({ success: true, message: 'Programación actualizada.' }));
    listarComparendosDisponibles = vi.fn().mockReturnValue(
      of({
        success: true,
        msg: 'Comparendos consultados exitosamente.',
        data: [
          {
            idComparendo: 12345,
            numeroExpediente: '760010001',
            numeroComparendo: '123456789',
            identificacion: '1144056789',
            nombreInfractor: 'Juan Carlos Pérez',
            contacto: null,
            fechaComparendo: '2026-12-05 09:30:00',
            comportamientoContrario: 'Comportamiento contrario a la convivencia',
          },
        ],
        pagination: { totalItems: 1, currentPage: 1, perPage: 15, totalPages: 1 },
      }),
    );
    inscribirPedagogia = vi
      .fn()
      .mockReturnValue(of({ success: true, msg: 'Asistente agregado correctamente.' }));

    await TestBed.configureTestingModule({
      imports: [ListaProgramacionPedagogia],
      providers: [
        provideRouter([]),
        {
          provide: PedagogiaService,
          useValue: {
            listarProgramacionesPedagogia,
            datosInicialesProgramacionPedagogia,
            obtenerDetalleProgramacionPedagogia,
            actualizarProgramacionPedagogia,
            listarComparendosDisponibles,
            inscribirPedagogia,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ListaProgramacionPedagogia);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('consulta el listado y muestra los campos disponibles en el JSON', () => {
    const texto = fixture.nativeElement.textContent.replace(/\s+/g, ' ').trim();
    const encabezados = Array.from(
      fixture.nativeElement.querySelectorAll('th') as NodeListOf<HTMLTableCellElement>,
    ).map((encabezado) => encabezado.textContent.trim());
    const celdas = Array.from(
      fixture.nativeElement.querySelectorAll(
        'tbody tr:first-child td',
      ) as NodeListOf<HTMLTableCellElement>,
    );

    expect(listarProgramacionesPedagogia).toHaveBeenCalledOnce();
    expect(encabezados).not.toContain('Id');
    expect(texto).toContain('10');
    expect(texto).toContain('Pedro A Perez Muriel A');
    expect(encabezados).toContain('Cupo usado');
    expect(celdas[4]?.textContent.trim()).toBe('0');
    expect(texto).not.toContain('Duración');
    expect(texto).not.toContain('Modalidad');
    expect(texto).not.toContain('Observaciones');
    expect(fixture.nativeElement.querySelector('table')).toBeTruthy();
  });

  it('omite la columna Id y pagina las programaciones por Id descendente', () => {
    const componente = fixture.componentInstance;
    const filaExistente = componente.filas()[0];
    componente.filas.set([filaExistente, { ...filaExistente, id: '4390' }]);
    componente.pageSize = 1;
    fixture.detectChanges();

    const encabezados = Array.from(
      fixture.nativeElement.querySelectorAll('th') as NodeListOf<HTMLTableCellElement>,
    ).map((encabezado) => encabezado.textContent.trim());

    expect(encabezados).not.toContain('Id');
    expect(componente.filasPagina()[0]?.['id']).toBe('4390');
  });

  it('usa los componentes compartidos de encabezado, conteo, tabla y botones', () => {
    const raiz = fixture.nativeElement as HTMLElement;

    expect(raiz.querySelector('app-page-header h1')?.textContent?.trim()).toBe(
      'Calendario de Programaciones',
    );
    expect(raiz.querySelector('app-etiqueta')?.textContent).toContain('1 programación');
    expect(raiz.querySelector('app-table')).not.toBeNull();
    expect(raiz.querySelectorAll('app-button')).toHaveLength(2);
  });

  it('muestra las acciones a la izquierda con su tooltip', () => {
    const encabezados = Array.from(
      fixture.nativeElement.querySelectorAll('th') as NodeListOf<HTMLTableCellElement>,
    ).map((encabezado) => encabezado.textContent.trim());
    const acciones = Array.from(
      fixture.nativeElement.querySelectorAll('tbody button, tbody a') as NodeListOf<HTMLElement>,
    );

    expect(encabezados[0]).toBe('Acciones');
    expect(acciones.map((accion) => accion.getAttribute('title'))).toEqual([
      'Agregar asistente',
      'Registrar asistencia',
      'Editar la programación de la pedagogía',
    ]);
  });

  it('abre asistencia sin exponer el ID en la URL y lo pasa como estado interno', () => {
    const enlace = fixture.nativeElement.querySelector(
      'a[title="Registrar asistencia"]',
    ) as HTMLAnchorElement | null;
    const enlaceDebug = fixture.debugElement.query(By.css('a[title="Registrar asistencia"]'));
    const routerLink = enlaceDebug.injector.get(RouterLink);

    expect(enlace?.href).toContain('/gestion-acceso-justicia/comparendo/pedagogia/asistencia');
    expect(enlace?.href).not.toContain('4388');
    expect(routerLink.state).toEqual({ programacionId: '4388' });
  });

  it('abre el modal, combina filtros de búsqueda y agrega el comparendo elegido', () => {
    const botonAgregar = fixture.nativeElement.querySelector(
      'button[title="Agregar asistente"]',
    ) as HTMLButtonElement;
    botonAgregar.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.modalAgregarAsistenteAbierto()).toBe(true);
    expect(listarComparendosDisponibles).toHaveBeenCalledWith(4388, {
      page: 1,
      per_page: 15,
    });

    fixture.componentInstance.formularioBusquedaComparendos.setValue({
      fecha: '2026-12-05',
      identificacion: '1144056789',
      comparendo: '',
    });
    fixture.componentInstance.buscarComparendosDisponibles(1);
    fixture.detectChanges();

    expect(listarComparendosDisponibles).toHaveBeenLastCalledWith(4388, {
      page: 1,
      per_page: 15,
      fecha: '2026-12-05',
      identificacion: '1144056789',
    });
    expect(fixture.nativeElement.textContent).toContain('Juan Carlos Pérez');
    expect(fixture.nativeElement.textContent).toContain('760010001');

    const agregarResultado = fixture.nativeElement.querySelector(
      'button[title="Agregar a Juan Carlos Pérez"]',
    ) as HTMLButtonElement;
    agregarResultado.click();

    expect(inscribirPedagogia).toHaveBeenCalledWith('1144056789', 12345, 4388, undefined);
    expect(fixture.componentInstance.modalAgregarAsistenteAbierto()).toBe(false);
    expect(fixture.componentInstance.resultadoAgregarAsistente()?.tipo).toBe('exito');
    expect(listarProgramacionesPedagogia).toHaveBeenCalledTimes(2);
  });

  it('muestra comparendos aunque la API no devuelva el nombre del infractor', () => {
    listarComparendosDisponibles.mockReturnValueOnce(
      of({
        success: true,
        msg: 'Comparendos consultados exitosamente.',
        data: [
          {
            idComparendo: 172887,
            numeroExpediente: '76-001-6-2020-61295',
            numeroComparendo: '002',
            identificacion: '94448558',
            nombreInfractor: '',
            contacto: null,
            fechaComparendo: '2020-08-02 03:24:17',
            comportamientoContrario:
              'Num. 2 Incumplir, desacatar, desconocer e impedir la función o la orden de policía',
          },
        ],
        pagination: { totalItems: 1, currentPage: 1, perPage: 15, totalPages: 1 },
      }),
    );

    const botonAgregar = fixture.nativeElement.querySelector(
      'button[title="Agregar asistente"]',
    ) as HTMLButtonElement;
    botonAgregar.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.errorComparendosDisponibles()).toBe('');
    expect(fixture.nativeElement.textContent).toContain('76-001-6-2020-61295');
    expect(fixture.nativeElement.textContent).toContain('Sin nombre registrado');
  });

  it('carga los datos al abrir la edición y actualiza la programación con PUT', () => {
    const fila = fixture.componentInstance.filas()[0];
    expect(fila).toBeDefined();
    fila!.registroOriginal = {
      id: 4388,
    };

    const botonEditar = fixture.nativeElement.querySelector(
      'button[title="Editar la programación de la pedagogía"]',
    ) as HTMLButtonElement;
    botonEditar.click();
    fixture.detectChanges();

    expect(datosInicialesProgramacionPedagogia).toHaveBeenCalledOnce();
    expect(obtenerDetalleProgramacionPedagogia).toHaveBeenCalledWith(4388);
    expect(fixture.componentInstance.modalEdicionAbierto()).toBe(true);
    expect(fixture.componentInstance.formularioEdicion.getRawValue()).toEqual({
      duracion: '60',
      fecha: '2026-12-10',
      hora: '08:00',
      pedagogiaId: '1',
      cupo: 10,
      capacitadorId: '7903',
      modalidad: 'presencial',
      lugar: 'Control a Construcciones HOLA',
      observaciones: 'Llevar documento de identidad',
    });

    fixture.componentInstance.guardarEdicion();

    expect(actualizarProgramacionPedagogia).toHaveBeenCalledWith(4388, {
      cupo: 10,
      pedagogia: { id: 1 },
      responsable: { id: 7903 },
      duracion: 60,
      fechaCita: { fecha: '2026-12-10' },
      fechaInicialISO: '2026-12-10T08:00:00-05:00',
      modalidad: 'Presencial',
      lugar: 'Control a Construcciones HOLA',
      observaciones: 'Llevar documento de identidad',
    });
    expect(fixture.componentInstance.modalEdicionAbierto()).toBe(false);
    expect(listarProgramacionesPedagogia).toHaveBeenCalledTimes(2);
  });
});
