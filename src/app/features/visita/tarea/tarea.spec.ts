import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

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
                  { idvisita: 3948, idsolicitud: 1, nombreEstado: 'Pendiente por visita' },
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
  });
});
