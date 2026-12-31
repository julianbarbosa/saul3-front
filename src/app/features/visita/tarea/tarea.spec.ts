import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';

import { PermisosService } from '../../../core/services/permisos.service';
import { VisitaService } from '../../../core/services/visita.service';
import { Tarea } from './tarea';

describe('Tarea', () => {
  let component: Tarea;
  let fixture: ComponentFixture<Tarea>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Tarea],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        {
          provide: VisitaService,
          useValue: {
            listarTareas: () =>
              of({
                success: true,
                data: [
                  {
                    idvisita: 3948,
                    idsolicitud: 1,
                    nombreEstado: 'Pendiente por visita',
                    ruta: '/visita/registrar/',
                  },
                  { idvisita: 3949, idsolicitud: 2, nombreEstado: 'pendienteprogramar' },
                ],
                totalItems: 2,
              }),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Tarea);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('el filtro Tipo Solicitud incluye Visita de Transporte Vertical y Todos no envía el tipo', () => {
    const tipo = component.columnas().find((columna) => columna.label === 'Tipo Solicitud');
    expect(tipo?.options).toEqual([
      { label: 'Control Preventivo', value: 'Control Preventivo' },
      { label: 'Visita Control LIOEP', value: 'Visita Control LIOEP' },
      { label: 'Visita Control Ornato', value: 'Visita Control Ornato' },
      { label: 'Control Posterior', value: 'Control Posterior' },
      { label: 'Visita de Transporte Vertical', value: 'Visita de Transporte Vertical' },
    ]);

    const listar = vi.spyOn(TestBed.inject(VisitaService), 'listarTareas');
    component.orderBy = 'direccion';
    component.orderDir = 'DESC';
    component.onFiltersChange({
      filter: {
        nombreTipoSolicitud: 'Visita de Transporte Vertical',
        direccion: 'CL 5',
      },
      page: 2,
      pageSize: 20,
    });
    expect(listar).toHaveBeenCalledWith({
      page: 2,
      pageSize: 20,
      filtros: {
        nombreTipoSolicitud: 'Visita de Transporte Vertical',
        direccion: 'CL 5',
      },
      orderBy: 'direccion',
      orderDir: 'DESC',
    });

    component.onFiltersChange({
      filter: { direccion: 'CL 5' },
      page: 1,
      pageSize: 10,
    });
    expect(listar).toHaveBeenLastCalledWith({
      page: 1,
      pageSize: 10,
      filtros: { direccion: 'CL 5' },
      orderBy: 'direccion',
      orderDir: 'DESC',
    });
  });

  it('muestra el estado resumido en app-etiqueta y el nombre completo como ayuda', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const etiquetas: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('app-etiqueta.tarea-estado'),
    );
    expect(etiquetas.map((etiqueta) => etiqueta.textContent?.trim())).toEqual([
      'Por visitar',
      'Por programar',
    ]);
    expect(etiquetas[0].getAttribute('title')).toBe('Pendiente por visita');

    const encabezados = Array.from(
      fixture.nativeElement.querySelectorAll('thead th'),
      (th) => (th as HTMLElement).textContent?.trim(),
    );
    expect(encabezados[0]?.startsWith('No Visita')).toBe(true);
    expect(encabezados.at(-1)).toBe('Acciones');

    const listado = fixture.nativeElement.querySelector('.contenedor-tabla') as HTMLElement;
    const filasTabla = Array.from(listado.querySelectorAll('tbody tr')) as HTMLTableRowElement[];
    const etiquetasFila = (fila: HTMLTableRowElement) =>
      Array.from(fila.querySelectorAll('.tabla-accion'), (boton) =>
        (boton as HTMLButtonElement).getAttribute('aria-label'),
      );
    expect(etiquetasFila(filasTabla[0])).toEqual([
      'Gestionar visita',
      'Ver historial',
      'Observar visita',
    ]);
    expect(etiquetasFila(filasTabla[1])).toEqual(['Ver historial', 'Observar visita']);
  });

  it('«Ver historial» abre la pantalla del historial con la solicitud en el estado', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    (
      fixture.nativeElement.querySelector(
        '.contenedor-tabla .tabla-accion[aria-label="Ver historial"]',
      ) as HTMLButtonElement
    ).click();

    expect(navegar).toHaveBeenCalledWith(['/visita/historial'], { state: { idSolicitud: 1 } });
  });

  it('«Observar visita» abre la gestión en solo lectura', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    (
      fixture.nativeElement.querySelector(
        '.contenedor-tabla .tabla-accion[aria-label="Observar visita"]',
      ) as HTMLButtonElement
    ).click();

    expect(navegar).toHaveBeenCalledWith(['/visita/gestionar'], {
      queryParams: { accion: 'observar' },
      state: { idVisita: 3948 },
    });
  });
});

describe('Tarea con permisos de acciones', () => {
  let fixture: ComponentFixture<Tarea>;
  let permisosUsuario: string[];

  beforeEach(async () => {
    permisosUsuario = ['controlconstrucciones_pasarcontrolposterior'];
    await TestBed.configureTestingModule({
      imports: [Tarea],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        {
          provide: PermisosService,
          useValue: { tiene: (codigo: string) => permisosUsuario.includes(codigo) },
        },
        {
          provide: VisitaService,
          useValue: {
            listarTareas: () =>
              of({
                success: true,
                data: [
                  {
                    idvisita: 10,
                    idsolicitud: 20,
                    nombreEstado: 'Pendiente por visita',
                    codigoEstado: 'pendientevisita',
                    nombreTipoSolicitud: 'Control Preventivo',
                    ruta: '/visita/registrar/',
                  },
                ],
                totalItems: 1,
              }),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Tarea);
    await fixture.whenStable();
  });

  it('no muestra radicado ni anulaciones aunque el usuario tenga los permisos', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const botones = Array.from(
      fixture.nativeElement.querySelectorAll('.contenedor-tabla .tabla-accion'),
      (boton) => (boton as HTMLButtonElement).getAttribute('aria-label'),
    );
    expect(botones).toEqual([
      'Gestionar visita',
      'Ver historial',
      'Observar visita',
      'Pasar a control posterior',
    ]);
  });

  it('no muestra «Pasar a control posterior» a quien no tiene el permiso', async () => {
    permisosUsuario = [];
    fixture = TestBed.createComponent(Tarea);
    await fixture.whenStable();
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector(
      '.contenedor-tabla .tabla-accion[aria-label="Pasar a control posterior"]',
    );
    expect(boton).toBeNull();
  });
});
