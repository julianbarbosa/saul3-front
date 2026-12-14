import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import {
  BandejaObjecionesService,
  ObjecionDetalle,
} from '../../../core/services/bandeja-objeciones.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { BandejaObjeciones } from './bandeja-objeciones';

describe('BandejaObjeciones', () => {
  let fixture: ComponentFixture<BandejaObjeciones>;
  let listar: ReturnType<typeof vi.fn>;
  let obtenerDetalle: ReturnType<typeof vi.fn>;
  let iniciarGestion: ReturnType<typeof vi.fn>;
  let registrarAnalisis: ReturnType<typeof vi.fn>;
  let registrarDecision: ReturnType<typeof vi.fn>;
  let cerrarGestion: ReturnType<typeof vi.fn>;
  let respuestaDetalle: ObjecionDetalle;

  beforeEach(async () => {
    listar = vi.fn().mockReturnValue(
      of({
        success: true,
        data: [
          {
            id: 139,
            idcomparendo: 619936,
            numero_radicado_orfeo: '20264199800094362',
            fechaobjecion: '2026-12-13 14:36:53',
            idestado: 151,
            fecha_inicio_gestion: null,
            fecha_cierre_gestion: null,
            estado_codigo: 'objecion_radicada',
            estado_nombre: 'Radicada',
            estado_tipo: 'abierto',
            numeroformato: '002',
            expediente: '76-001-6-2024-100667',
            fechacomparendo: '2026-12-13 20:17:31',
            identificacioninfractor: '1004810625',
            nombreinfractor: 'JOEL DAVID',
            apellidoinfractor: 'ORELLANOS ORTEGA',
            idinspeccion: 410,
          },
        ],
        totalItems: 1,
        currentPage: 1,
        numPerPage: 15,
        totalPages: 1,
      }),
    );
    respuestaDetalle = {
      fechaobjecion: '2026-12-13T19:36:53.000000Z',
      idcomparendo: 619936,
      numero_radicado_orfeo: '20264199800094362',
      idestado: 151,
      imponermedida: null,
      argumentos: 'Solicito revisión del comparendo',
      telefono: '3001234567',
      email: 'prueba@correo.com',
      direccionnotifica: 'Calle 1 # 2-3 Cali',
      conciliacion: null,
      recursoapelacion: null,
      decision: null,
      fecha_inicio_gestion: null,
      fecha_cierre_gestion: null,
      comparendo: {
        expediente: '76-001-6-2024-100667',
        fechacomparendo: '2026-12-14T01:17:31.000000Z',
        identificacioninfractor: '1004810625',
        nombreinfractor: 'JOEL DAVID',
        apellidoinfractor: 'ORELLANOS ORTEGA',
        direccion: 'Calle 13 A Carrera 9',
        inspeccion: 'INSPECCIÓN FRAYDAMIAN',
        barrio: 'EL CALVARIO',
        hechos: 'Hechos del comparendo',
        descargos: 'Descargos del infractor',
        estado: null,
      },
      estado: {
        nombre: 'Radicada',
        descripcion: 'Objeción recibida y pendiente de gestión.',
        codigo: 'objecion_radicada',
        tipo: 'abierto',
      },
      archivos: [],
      historial_estados: [],
    };
    obtenerDetalle = vi.fn().mockImplementation(() =>
      of({
        success: true,
        data: respuestaDetalle,
      }),
    );
    iniciarGestion = vi.fn().mockReturnValue(
      of({
        success: true,
        msg: 'La gestión de la objeción se inició correctamente.',
        data: {
          idObjecion: 139,
          estado: 'objecion_en_gestion',
          estado_nombre: 'En gestión',
          fecha_inicio_gestion: '2026-12-13 15:40:00',
        },
      }),
    );
    registrarAnalisis = vi
      .fn()
      .mockReturnValue(of({ success: true, msg: 'Análisis registrado correctamente.' }));
    registrarDecision = vi.fn().mockReturnValue(
      of({
        success: true,
        msg: 'La decisión de la objeción fue registrada correctamente.',
        data: {
          id: 139,
          idestado: 0,
          estado: 'Objeción decidida',
          decision: 'Se declara procedente la objeción presentada por el ciudadano.',
        },
      }),
    );
    cerrarGestion = vi.fn().mockReturnValue(
      of({
        success: true,
        msg: 'La gestión de la objeción fue cerrada correctamente.',
        data: {
          id: 139,
          idestado: 0,
          estado: 'Objeción finalizada',
          fecha_cierre_gestion: '2026-12-13 17:00:00',
        },
      }),
    );

    await TestBed.configureTestingModule({
      imports: [BandejaObjeciones],
      providers: [
        provideRouter([]),
        {
          provide: BandejaObjecionesService,
          useValue: {
            listar,
            obtenerDetalle,
            iniciarGestion,
            registrarAnalisis,
            registrarDecision,
            cerrarGestion,
          },
        },
        {
          provide: PermisosService,
          useValue: {
            tiene: (permiso: string) =>
              [
                'objecion_ver_detalle',
                'objecion_iniciar_gestion',
                'objecion_registrar_analisis',
                'objecion_registrar_decision',
                'objecion_cerrar',
              ].includes(permiso),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BandejaObjeciones);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('muestra el encabezado compartido y los campos de la bandeja', () => {
    const raiz = fixture.nativeElement as HTMLElement;

    expect(listar).toHaveBeenCalledWith({
      currentPage: 1,
      numPerPage: 15,
    });
    expect(raiz.querySelector('app-page-header h1')?.textContent?.trim()).toBe(
      'Bandeja de Objeciones',
    );
    expect(raiz.querySelector('app-table')).not.toBeNull();
    expect(raiz.textContent).not.toContain('Objeción');
    expect(raiz.textContent).toContain('JOEL DAVID');
    expect(raiz.textContent).toContain('ORELLANOS ORTEGA');
    expect(raiz.textContent).toContain('Radicada');
    expect(raiz.textContent).toContain('Radicado ORFEO');
    expect(raiz.textContent).toContain('20264199800094362');
    expect(raiz.textContent).not.toContain('Inspección');
  });

  it('no muestra los campos de búsqueda superiores', () => {
    const raiz = fixture.nativeElement as HTMLElement;

    expect(raiz.querySelector('.fila-filtros-columnas')).toBeNull();
    expect(raiz.querySelector('input[aria-label="Filtrar por Comparendo"]')).toBeNull();
    expect(raiz.querySelector('input[aria-label="Filtrar por Expediente"]')).toBeNull();
    expect(raiz.querySelector('input[aria-label="Filtrar por Identificación"]')).toBeNull();
    expect(raiz.querySelector('input[aria-label="Filtrar por Estado"]')).toBeNull();
  });

  it('filtra localmente los datos cargados y restaura la tabla al limpiar', () => {
    const llamadasIniciales = listar.mock.calls.length;
    fixture.componentInstance.onFiltersChange({
      filter: { expediente: '76-001-6' },
      page: 1,
      pageSize: 15,
    });

    expect(fixture.componentInstance.filas()).toHaveLength(1);
    expect(fixture.componentInstance.total()).toBe(1);
    expect(listar).toHaveBeenCalledTimes(llamadasIniciales);

    fixture.componentInstance.onFiltersChange({
      filter: { expediente: 'no-existe' },
      page: 1,
      pageSize: 15,
    });
    expect(fixture.componentInstance.filas()).toHaveLength(0);
    expect(fixture.componentInstance.total()).toBe(0);

    fixture.componentInstance.onFiltersChange({
      filter: {},
      page: 1,
      pageSize: 15,
    });
    expect(fixture.componentInstance.filas()).toHaveLength(1);
    expect(fixture.componentInstance.total()).toBe(1);
    expect(listar).toHaveBeenCalledTimes(llamadasIniciales);
  });

  it('mantiene la paginación del servicio cuando se cambia de página', () => {
    fixture.componentInstance.onFiltersChange({
      filter: {},
      page: 2,
      pageSize: 15,
    });

    expect(listar).toHaveBeenLastCalledWith({
      currentPage: 2,
      numPerPage: 15,
    });
  });

  it('abre el detalle con la acción Ver sin exponer el identificador en la navegación', () => {
    respuestaDetalle = { ...respuestaDetalle, imponermedida: true };
    const encabezados = Array.from(
      fixture.nativeElement.querySelectorAll(
        'thead tr:last-child th',
      ) as NodeListOf<HTMLTableCellElement>,
    ).map((encabezado) => encabezado.textContent?.trim() ?? '');
    const botonVer = fixture.nativeElement.querySelector(
      'button[aria-label="Ver detalle de la objeción"]',
    ) as HTMLButtonElement;

    expect(encabezados.slice(0, 2)).toEqual(['Acciones', 'Radicado ORFEO']);
    botonVer.click();
    fixture.detectChanges();

    expect(obtenerDetalle).toHaveBeenCalledWith(139);
    expect(fixture.nativeElement.textContent).toContain('Solicito revisión del comparendo');
    expect(fixture.nativeElement.textContent).toContain('76-001-6-2024-100667');
    expect(fixture.nativeElement.textContent).toContain('20264199800094362');
    expect(fixture.nativeElement.textContent).toContain('2026-12-13 19:36');
    const etiquetaImponerMedida = Array.from(
      fixture.nativeElement.querySelectorAll('dt') as NodeListOf<HTMLElement>,
    ).find((etiqueta) => etiqueta.textContent?.trim() === 'Imponer medida');
    expect(etiquetaImponerMedida?.nextElementSibling?.textContent?.trim()).toBe('Sí');
    expect(fixture.nativeElement.textContent).not.toContain('139');
    expect(TestBed.inject(Router).url).not.toContain('139');
  });

  it('organiza el detalle en información, archivos e historial', () => {
    const botonVer = fixture.nativeElement.querySelector(
      'button[aria-label="Ver detalle de la objeción"]',
    ) as HTMLButtonElement;
    botonVer.click();
    fixture.detectChanges();

    const titulos = fixture.nativeElement.querySelectorAll(
      '#informacion-objecion-titulo, #archivos-objecion-titulo, #historial-objecion-titulo',
    ) as NodeListOf<HTMLElement>;
    const bloques = Array.from(titulos).map((titulo) => titulo.textContent?.trim());

    expect(bloques).toEqual(['Información de la objeción', 'Archivos', 'Historial']);
    expect(fixture.nativeElement.querySelector('.detalle-objecion-informacion.card')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('.detalle-objecion-seccion--archivos.card'),
    ).toBeNull();
    expect(
      fixture.nativeElement.querySelector('.detalle-objecion-seccion--historial.card'),
    ).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No hay archivos adjuntos.');
    expect(fixture.nativeElement.textContent).toContain('No hay cambios de estado registrados.');
  });

  it('ordena el historial ascendentemente y muestra un icono por estado', () => {
    respuestaDetalle = {
      ...respuestaDetalle,
      historial_estados: [
        {
          created_at: '2026-12-13T21:00:00.000000Z',
          observacion: 'Se registró la decisión.',
          estado_anterior: null,
          estado_nuevo: {
            nombre: 'Decidida',
            descripcion: null,
            codigo: 'objecion_decidida',
            tipo: 'cerrado',
          },
          usuario: null,
        },
        {
          created_at: '2026-12-13T19:00:00.000000Z',
          observacion: 'Se radicó la objeción.',
          estado_anterior: null,
          estado_nuevo: {
            nombre: 'Radicada',
            descripcion: null,
            codigo: 'objecion_radicada',
            tipo: 'abierto',
          },
          usuario: null,
        },
        {
          created_at: '2026-12-13T20:00:00.000000Z',
          observacion: 'El inspector inició la gestión.',
          estado_anterior: null,
          estado_nuevo: {
            nombre: 'En gestión',
            descripcion: null,
            codigo: 'objecion_en_gestion',
            tipo: 'abierto',
          },
          usuario: null,
        },
      ],
    };

    const botonVer = fixture.nativeElement.querySelector(
      'button[aria-label="Ver detalle de la objeción"]',
    ) as HTMLButtonElement;
    botonVer.click();
    fixture.detectChanges();

    const eventos = Array.from(
      fixture.nativeElement.querySelectorAll(
        '.detalle-objecion-historial__contenido strong',
      ) as NodeListOf<HTMLElement>,
    ).map((titulo) => titulo.textContent?.trim());
    const iconos = Array.from(
      fixture.nativeElement.querySelectorAll(
        '.detalle-objecion-historial__icono i',
      ) as NodeListOf<HTMLElement>,
    ).map((icono) => icono.className);
    const fechas = Array.from(
      fixture.nativeElement.querySelectorAll(
        '.detalle-objecion-historial__contenido time',
      ) as NodeListOf<HTMLElement>,
    ).map((fecha) => fecha.textContent?.trim());

    expect(eventos).toEqual(['Radicada', 'En gestión', 'Decidida']);
    expect(fechas).toEqual(['2026-12-13 19:00:00', '2026-12-13 20:00:00', '2026-12-13 21:00:00']);
    expect(iconos[0]).toContain('bi-file-earmark-plus');
    expect(iconos[1]).toContain('bi-gear');
    expect(iconos[2]).toContain('bi-check-circle');
  });

  it('no permite registrar decisión antes de iniciar la gestión', () => {
    const botonVer = fixture.nativeElement.querySelector(
      'button[aria-label="Ver detalle de la objeción"]',
    ) as HTMLButtonElement;
    botonVer.click();
    fixture.detectChanges();

    const botonDecision = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((boton) => boton.textContent?.trim() === 'Registrar decisión');

    expect(botonDecision).toBeUndefined();
    expect(fixture.componentInstance.mostrarBotonRegistrarDecision()).toBe(false);
    fixture.componentInstance.abrirFormularioDecision();
    fixture.componentInstance.registrarDecision();
    expect(fixture.componentInstance.formularioDecisionAbierto()).toBe(false);
    expect(registrarDecision).not.toHaveBeenCalled();
  });

  it('solo permite iniciar la gestión cuando la objeción está radicada', () => {
    const botonVer = fixture.nativeElement.querySelector(
      'button[aria-label="Ver detalle de la objeción"]',
    ) as HTMLButtonElement;
    botonVer.click();
    fixture.detectChanges();

    fixture.componentInstance.detalle.update((detalle) =>
      detalle
        ? {
            ...detalle,
            estado: {
              nombre: 'Pendiente de clasificación',
              descripcion: null,
              codigo: 'sin_clasificar',
              tipo: null,
            },
          }
        : detalle,
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.mostrarBotonIniciarGestion()).toBe(false);
    fixture.componentInstance.abrirFormularioGestion();
    expect(iniciarGestion).not.toHaveBeenCalled();
  });

  it('muestra la medida como Sí/No para valores numéricos', () => {
    expect(fixture.componentInstance.textoImponerMedida(1)).toBe('Sí');
    expect(fixture.componentInstance.textoImponerMedida('true')).toBe('Sí');
    expect(fixture.componentInstance.textoImponerMedida(0)).toBe('No');
  });

  it('formatea la fecha de radicación desde el valor de fechaobjecion', () => {
    expect(fixture.componentInstance.formatearFechaRadicacion('2026-12-13 19:08:47')).toBe(
      '2026-12-13 19:08',
    );
    expect(fixture.componentInstance.formatearFechaRadicacion('2026-12-13T19:08:47.000000Z')).toBe(
      '2026-12-13 19:08',
    );
  });

  it('inicia la gestión al abrir el formulario y registra el análisis', () => {
    const botonVer = fixture.nativeElement.querySelector(
      'button[aria-label="Ver detalle de la objeción"]',
    ) as HTMLButtonElement;
    botonVer.click();
    fixture.detectChanges();
    respuestaDetalle = {
      ...respuestaDetalle,
      fecha_inicio_gestion: '2026-12-13 15:40:00',
      estado: {
        nombre: 'En gestión',
        descripcion: 'Objeción en gestión.',
        codigo: 'objecion_en_gestion',
        tipo: 'abierto',
      },
      historial_estados: [
        {
          created_at: '2026-12-13T20:40:00.000000Z',
          observacion: 'Inicio de gestión',
          estado_anterior: null,
          estado_nuevo: {
            nombre: 'En gestión',
            descripcion: 'Objeción en gestión.',
            codigo: 'objecion_en_gestion',
            tipo: 'abierto',
          },
          usuario: null,
        },
      ],
    };

    const botonIniciar = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((boton) => boton.textContent?.trim() === 'Iniciar gestión');
    expect(botonIniciar).toBeDefined();
    expect(fixture.componentInstance.mostrarBotonIniciarGestion()).toBe(true);
    botonIniciar?.click();
    fixture.detectChanges();

    expect(iniciarGestion).toHaveBeenCalledWith(139);
    expect(obtenerDetalle).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent).toContain('En gestión');
    expect(fixture.nativeElement.querySelector('#analisis-objecion')).not.toBeNull();
    expect(fixture.componentInstance.mostrarBotonIniciarGestion()).toBe(false);
    expect(fixture.componentInstance.mostrarBotonRegistrarDecision()).toBe(false);

    respuestaDetalle = {
      ...respuestaDetalle,
      archivos: [{ nombre: 'soporte.pdf' }],
      estado: {
        nombre: 'Pendiente de decisión',
        descripcion: null,
        codigo: 'objecion_pendiente_decision',
        tipo: 'abierto',
      },
      historial_estados: [
        ...respuestaDetalle.historial_estados,
        {
          created_at: '2026-12-13T20:45:00.000000Z',
          observacion: 'Análisis registrado',
          estado_anterior: null,
          estado_nuevo: null,
          usuario: null,
        },
      ],
    };
    fixture.componentInstance.formularioAnalisis.controls.analisis.setValue(
      'Se revisaron los argumentos y soportes del caso.',
    );
    fixture.componentInstance.registrarAnalisis();
    fixture.detectChanges();

    expect(registrarAnalisis).toHaveBeenCalledWith(
      139,
      'Se revisaron los argumentos y soportes del caso.',
    );
    expect(fixture.nativeElement.textContent).toContain('Análisis registrado correctamente.');
    expect(fixture.nativeElement.textContent).toContain('Pendiente de decisión');
    expect(obtenerDetalle).toHaveBeenCalledTimes(3);
    expect(fixture.nativeElement.textContent).toContain('Análisis registrado');
    expect(fixture.nativeElement.textContent).toContain('1 archivo(s) adjunto(s)');
    expect(fixture.componentInstance.mostrarBotonRegistrarAnalisis()).toBe(false);
    expect(fixture.componentInstance.mostrarBotonRegistrarDecision()).toBe(true);
  });

  it('envía la decisión, la medida y los campos opcionales al servicio', () => {
    const botonVer = fixture.nativeElement.querySelector(
      'button[aria-label="Ver detalle de la objeción"]',
    ) as HTMLButtonElement;
    botonVer.click();
    fixture.detectChanges();
    respuestaDetalle = {
      ...respuestaDetalle,
      fecha_inicio_gestion: '2026-12-13 15:40:00',
      estado: {
        nombre: 'Pendiente de decisión',
        descripcion: null,
        codigo: 'objecion_pendiente_decision',
        tipo: 'abierto',
      },
      historial_estados: [
        {
          created_at: '2026-12-13T20:45:00.000000Z',
          observacion: 'Se revisaron los argumentos y soportes del caso.',
          estado_anterior: null,
          estado_nuevo: null,
          usuario: null,
        },
      ],
    };
    fixture.componentInstance.detalle.set(respuestaDetalle);
    fixture.detectChanges();

    respuestaDetalle = {
      ...respuestaDetalle,
      idestado: 0,
      decision: 'Se declara procedente la objeción presentada por el ciudadano.',
      estado: {
        nombre: 'Decidida',
        descripcion: null,
        codigo: 'objecion_decidida',
        tipo: 'cerrado',
      },
      historial_estados: [
        {
          created_at: '2026-12-13T21:00:00.000000Z',
          observacion: 'Decisión registrada',
          estado_anterior: null,
          estado_nuevo: null,
          usuario: null,
        },
      ],
    };

    const botonDecision = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((boton) => boton.textContent?.trim() === 'Registrar decisión');
    expect(botonDecision).toBeDefined();
    botonDecision?.click();
    fixture.detectChanges();

    fixture.componentInstance.formularioDecision.setValue({
      decision: 'Se declara procedente la objeción presentada por el ciudadano.',
      imponermedida: '0',
      conciliacion: '',
      recursoapelacion: '',
    });
    fixture.componentInstance.registrarDecision();
    fixture.detectChanges();

    expect(registrarDecision).toHaveBeenCalledWith(139, {
      decision: 'Se declara procedente la objeción presentada por el ciudadano.',
      imponermedida: 0,
      conciliacion: null,
      recursoapelacion: null,
    });
    expect(fixture.nativeElement.textContent).toContain('Decidida');
    expect(fixture.nativeElement.textContent).toContain(
      'La decisión de la objeción fue registrada correctamente.',
    );
    expect(obtenerDetalle).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent).toContain('Decisión registrada');
    expect(fixture.componentInstance.mostrarBotonIniciarGestion()).toBe(false);
    expect(fixture.componentInstance.mostrarBotonRegistrarDecision()).toBe(false);
  });

  it('cierra una objeción decidida y refresca su historial', () => {
    const botonVer = fixture.nativeElement.querySelector(
      'button[aria-label="Ver detalle de la objeción"]',
    ) as HTMLButtonElement;
    botonVer.click();
    fixture.detectChanges();

    respuestaDetalle = {
      ...respuestaDetalle,
      decision: 'Se declara procedente la objeción presentada por el ciudadano.',
      estado: {
        nombre: 'Decidida',
        descripcion: null,
        codigo: 'objecion_decidida',
        tipo: 'cerrado',
      },
    };
    fixture.componentInstance.detalle.set(respuestaDetalle);
    fixture.detectChanges();

    const botonCerrar = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((boton) => boton.textContent?.trim() === 'Cerrar gestión');
    expect(botonCerrar).toBeDefined();
    botonCerrar?.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#observacion-cierre-objecion')).not.toBeNull();

    respuestaDetalle = {
      ...respuestaDetalle,
      idestado: 0,
      fecha_cierre_gestion: '2026-12-13 17:00:00',
      estado: {
        nombre: 'Objeción finalizada',
        descripcion: null,
        codigo: 'objecion_finalizada',
        tipo: 'cerrado',
      },
      historial_estados: [
        {
          created_at: '2026-12-13T22:00:00.000000Z',
          observacion: 'Se finaliza la gestión',
          estado_anterior: null,
          estado_nuevo: {
            nombre: 'Objeción finalizada',
            descripcion: null,
            codigo: 'objecion_finalizada',
            tipo: 'cerrado',
          },
          usuario: null,
        },
      ],
    };
    fixture.componentInstance.registrarCierre();
    fixture.detectChanges();

    expect(cerrarGestion).toHaveBeenCalledWith(
      139,
      'Se finaliza la gestión una vez registrada y comunicada la decisión correspondiente.',
    );
    expect(obtenerDetalle).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent).toContain('Objeción finalizada');
    expect(fixture.nativeElement.textContent).toContain('Se finaliza la gestión');
    expect(fixture.nativeElement.textContent).toContain(
      'La gestión de la objeción fue cerrada correctamente.',
    );
    expect(fixture.componentInstance.mostrarBotonCerrarGestion()).toBe(false);
    expect(fixture.componentInstance.mostrarBotonIniciarGestion()).toBe(false);
    expect(fixture.componentInstance.mostrarBotonRegistrarAnalisis()).toBe(false);
    expect(fixture.componentInstance.mostrarBotonRegistrarDecision()).toBe(false);
  });
});
