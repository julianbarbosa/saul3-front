import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';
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
      'Observaciones',
    ]);
    expect(etiquetasFila(filasTabla[1])).toEqual(['Ver historial', 'Observaciones']);
  });
});

describe('Tarea con roles de acciones', () => {
  let fixture: ComponentFixture<Tarea>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Tarea],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            obtenerUsuario: () => ({
              roles: [
                'controlconstrucciones_anularvisita',
                'controlconstrucciones_anularasignacion',
                'controlconstrucciones_pasarcontrolposterior',
              ],
            }),
          },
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

  it('muestra en la columna Acciones los botones que habilita el rol', async () => {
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
      'Observaciones',
      'Editar número de radicado',
      'Anular asignación',
      'Pasar a control posterior',
      'Anular visita',
    ]);
  });
});
