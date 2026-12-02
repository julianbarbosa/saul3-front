import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VisitaDuplicada } from '../../../../core/interfaces/visita.interface';
import { VisitasDuplicadas } from './visitas-duplicadas';

const visita = (
  idVisita: number,
  coincidePor: VisitaDuplicada['coincidePor'],
): VisitaDuplicada => ({
  idVisita,
  idSolicitud: 900 + idVisita,
  radicado: `20264173010000${idVisita}`,
  tipoVisita: 'Control Preventivo',
  estado: 'Pendiente de visita',
  direccion: 'CL 23 1 25',
  npn: '760010100031200030039000000039',
  coincidePor,
});

describe('VisitasDuplicadas', () => {
  let fixture: ComponentFixture<VisitasDuplicadas>;
  let component: VisitasDuplicadas;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [VisitasDuplicadas] }).compileComponents();
    fixture = TestBed.createComponent(VisitasDuplicadas);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('visitas', [
      visita(11, 'direccion'),
      visita(12, 'direccion_npn'),
    ]);
    fixture.detectChanges();
  });

  it('lista las visitas en proceso y por qué coinciden', () => {
    const filas = fixture.nativeElement.querySelectorAll('tbody tr');

    expect(filas).toHaveLength(2);
    expect(filas[0].textContent).toContain('Pendiente de visita');
    expect(filas[1].textContent).toContain('Dirección y NPN');
    expect(fixture.nativeElement.textContent).toContain('Hay 2 visitas en proceso');
  });

  it('«Continuar» cierra el aviso sin bloquear', () => {
    let continuo = false;
    component.continuar.subscribe(() => (continuo = true));

    (fixture.nativeElement.querySelector('.modal-footer button') as HTMLButtonElement).click();

    expect(continuo).toBe(true);
  });
});
