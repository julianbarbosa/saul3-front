import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { calcularEstadoPaso, PasoLineaAvance, LineaDeAvance } from './linea-de-avance';

/** Anfitrión de prueba: así se usa la línea de avance desde un módulo. */
@Component({
  imports: [LineaDeAvance],
  template: `
    <app-linea-de-avance
      prefijoId="prueba"
      [pasos]="pasos"
      [pasoActual]="pasoActual"
      [pasosHechos]="pasosHechos"
      (abrir)="abiertos.push($event)"
      (continuar)="continuados.push($event)"
    >
      <ng-template let-paso let-indice="indice">
        <p class="contenido">{{ indice }} - {{ paso.nombre }}</p>
      </ng-template>
    </app-linea-de-avance>
  `,
})
class Anfitrion {
  pasos: PasoLineaAvance[] = [
    { id: 0, nombre: 'Mapa' },
    { id: 11, nombre: 'Datos generales' },
    { id: 12, nombre: 'Licencia' },
  ];
  pasoActual = 0;
  pasosHechos: ReadonlySet<number> = new Set();
  abiertos: number[] = [];
  continuados: number[] = [];
}

describe('LineaDeAvance', () => {
  let fixture: ComponentFixture<Anfitrion>;
  let anfitrion: Anfitrion;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Anfitrion] }).compileComponents();
    fixture = TestBed.createComponent(Anfitrion);
    anfitrion = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  const raiz = (): HTMLElement => fixture.nativeElement;
  const pasos = (): HTMLElement[] => [...raiz().querySelectorAll<HTMLElement>('.paso')];
  const cuerpos = (): HTMLElement[] => [...raiz().querySelectorAll<HTMLElement>('.paso__cuerpo')];

  it('pinta un paso numerado por elemento, con su id', () => {
    expect(pasos()).toHaveLength(3);
    expect(pasos().map((paso) => paso.querySelector('.paso__numero')?.textContent?.trim())).toEqual(
      ['1', '2', '3'],
    );
    expect(pasos().map((paso) => paso.id)).toEqual(['prueba-0', 'prueba-11', 'prueba-12']);
  });

  it('muestra solo el cuerpo del paso actual, con el contenido del template', () => {
    expect(cuerpos().map((cuerpo) => cuerpo.hidden)).toEqual([false, true, true]);
    // Los cerrados también se dibujan (ocultos): así no pierden sus valores.
    expect(raiz().querySelectorAll('.contenido')).toHaveLength(3);
    expect(cuerpos()[0].textContent).toContain('0 - Mapa');
  });

  it('marca los estados y la accesibilidad del paso actual', async () => {
    anfitrion.pasoActual = 1;
    anfitrion.pasosHechos = new Set([0]);
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(pasos()[0].classList).toContain('paso--hecho');
    expect(pasos()[1].classList).toContain('paso--actual');
    expect(pasos()[2].classList).toContain('paso--pendiente');

    const encabezado = pasos()[1].querySelector('.paso__encabezado')!;
    expect(encabezado.getAttribute('aria-expanded')).toBe('true');
    expect(encabezado.getAttribute('aria-current')).toBe('step');
    expect(encabezado.getAttribute('aria-controls')).toBe('prueba-cuerpo-11');
    expect(pasos()[0].querySelector('.paso__encabezado')?.getAttribute('aria-current')).toBeNull();
  });

  it('emite abrir con el índice al pulsar un encabezado', () => {
    pasos()[2].querySelector<HTMLButtonElement>('.paso__encabezado')!.click();
    expect(anfitrion.abiertos).toEqual([2]);
  });

  it('emite continuar con el índice y no hay Continuar en el último paso', () => {
    pasos()[0].querySelector<HTMLButtonElement>('.paso__acciones button')!.click();
    expect(anfitrion.continuados).toEqual([0]);
    expect(pasos()[2].querySelector('.paso__acciones')).toBeNull();
  });
});

describe('calcularEstadoPaso', () => {
  it('actual, hecho o pendiente', () => {
    const hechos = new Set([0]);
    expect(calcularEstadoPaso(1, 1, hechos)).toBe('actual');
    expect(calcularEstadoPaso(0, 1, hechos)).toBe('hecho');
    expect(calcularEstadoPaso(2, 1, hechos)).toBe('pendiente');
  });
});
