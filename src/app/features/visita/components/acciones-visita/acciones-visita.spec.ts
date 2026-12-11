import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { PermisosService } from '../../../../core/services/permisos.service';
import {
  AccionesVisita,
  PERMISO_VISITA_FIRMAR,
  PERMISO_VISITA_GESTIONAR,
  PERMISO_VISITA_REVISAR,
} from './acciones-visita';

function crearPermisosMock(lista: string[], userId: number | null = 42) {
  const set = new Set(lista);
  return {
    tiene: (codigo: string) => set.has(codigo),
    tieneAlguno: (codigos: readonly string[]) => codigos.some((c) => set.has(c)),
    userId: () => userId,
  };
}

describe('AccionesVisita', () => {
  async function crearComponente(permisos: string[], userId: number | null = 42) {
    await TestBed.configureTestingModule({
      imports: [AccionesVisita],
      providers: [{ provide: PermisosService, useValue: crearPermisosMock(permisos, userId) }],
    }).compileComponents();

    const fixture: ComponentFixture<AccionesVisita> = TestBed.createComponent(AccionesVisita);
    return fixture;
  }

  function textosBotones(fixture: ComponentFixture<AccionesVisita>): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('button')).map((b: unknown) =>
      ((b as HTMLButtonElement).textContent ?? '').trim(),
    );
  }

  it('no muestra nada si el usuario no tiene ninguno de los permisos', async () => {
    const fixture = await crearComponente([]);
    fixture.componentRef.setInput('estado', { codigo: 'pendientevisita' });
    fixture.detectChanges();

    expect(textosBotones(fixture)).toEqual([]);
  });

  it('muestra Enviar a revisión solo si el usuario es el visitador asignado', async () => {
    const fixture = await crearComponente([PERMISO_VISITA_GESTIONAR], 42);

    fixture.componentRef.setInput('estado', { codigo: 'pendientevisita' });
    fixture.componentRef.setInput('idVisitador', 42);
    fixture.detectChanges();
    expect(textosBotones(fixture)).toEqual(['Generar PDF', 'Enviar a revisión']);

    fixture.componentRef.setInput('idVisitador', 99);
    fixture.detectChanges();
    expect(textosBotones(fixture)).toEqual(['Generar PDF']);

    fixture.componentRef.setInput('estado', { codigo: 'devuelto' });
    fixture.componentRef.setInput('idVisitador', 42);
    fixture.detectChanges();
    expect(textosBotones(fixture)).toEqual(['Generar PDF', 'Enviar a revisión']);
  });

  it('muestra botones de revisor en estado pendienteverificar', async () => {
    const fixture = await crearComponente([PERMISO_VISITA_REVISAR]);
    fixture.componentRef.setInput('estado', { codigo: 'pendienteverificar' });
    fixture.detectChanges();

    expect(textosBotones(fixture)).toEqual(['Generar PDF', 'Devolver', 'Pasar a firma']);
  });

  it('muestra botones de firmante solo por codigo preaprobada', async () => {
    const fixture = await crearComponente([PERMISO_VISITA_FIRMAR]);
    fixture.componentRef.setInput('estado', { codigo: 'preaprobada' });
    fixture.detectChanges();
    expect(textosBotones(fixture)).toEqual(['Generar PDF', 'Devolver', 'Firmar']);

    fixture.componentRef.setInput('estado', { codigo: 'otro' });
    fixture.detectChanges();
    expect(textosBotones(fixture)).toEqual(['Generar PDF']);
  });

  it('en otros estados solo muestra Generar PDF si tiene alguno de los permisos', async () => {
    const fixture = await crearComponente([PERMISO_VISITA_GESTIONAR]);
    fixture.componentRef.setInput('estado', { codigo: 'emitido' });
    fixture.detectChanges();

    expect(textosBotones(fixture)).toEqual(['Generar PDF']);
  });

  it('pone las acciones administrativas en el recuadro y el PDF con los estados afuera', async () => {
    const fixture = await crearComponente([
      PERMISO_VISITA_REVISAR,
      'visita_editar_radicado',
      'visita_anular_asignacion',
      'visita_anular_visita',
    ]);
    fixture.componentRef.setInput('estado', { codigo: 'pendienteverificar' });
    fixture.detectChanges();

    const raiz: HTMLElement = fixture.nativeElement;
    const tarjeta = raiz.querySelector('.acciones-visita__tarjeta') as HTMLElement;
    const flujo = raiz.querySelector('.acciones-visita__flujo') as HTMLElement;

    expect(tarjeta.querySelector('h2')?.textContent?.trim()).toBe('Acciones de la visita');
    // Solo ícono: el nombre va en aria-label (lector de pantalla) y en title (al pasar el mouse).
    const iconos = Array.from(tarjeta.querySelectorAll('button'));
    expect(iconos.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Cambiar radicado',
      'Anular asignación',
      'Anular visita',
    ]);
    expect(iconos.map((b) => b.title)).toEqual([
      'Cambiar radicado',
      'Anular asignación',
      'Anular visita',
    ]);
    expect(
      Array.from(flujo.querySelectorAll('button')).map((b) => (b.textContent ?? '').trim()),
    ).toEqual(['Generar PDF', 'Devolver', 'Pasar a firma']);
    expect(flujo.closest('.acciones-visita__tarjeta')).toBeNull();
    // Anular asignación en naranja y anular visita en rojo.
    // Usa el componente app-button: azul, advertencia (naranja) y peligro (rojo).
    expect(iconos.every((b) => b.classList.contains('ssj-boton--solo-icono'))).toBe(true);
    expect(iconos[0].classList).not.toContain('ssj-boton--advertencia');
    expect(iconos[0].classList).not.toContain('ssj-boton--peligro');
    expect(iconos[1].classList).toContain('ssj-boton--advertencia');
    expect(iconos[2].classList).toContain('ssj-boton--peligro');
  });

  it('sin permisos administrativos no muestra el recuadro', async () => {
    const fixture = await crearComponente([PERMISO_VISITA_REVISAR]);
    fixture.componentRef.setInput('estado', { codigo: 'pendienteverificar' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.acciones-visita__tarjeta')).toBeNull();
    expect(textosBotones(fixture)).toEqual(['Generar PDF', 'Devolver', 'Pasar a firma']);
  });

  it('solo los botones del recuadro llevan ícono; los de estado van solo con texto', async () => {
    const fixture = await crearComponente([
      PERMISO_VISITA_REVISAR,
      'visita_editar_radicado',
      'visita_anular_asignacion',
      'visita_anular_visita',
    ]);
    fixture.componentRef.setInput('estado', { codigo: 'pendienteverificar' });
    fixture.detectChanges();

    // Bootstrap Icons, los mismos que usan las acciones de las tablas.
    const iconos = Array.from(fixture.nativeElement.querySelectorAll('button i.bi')).map((i) =>
      (i as HTMLElement).className.replace('bi ', ''),
    );

    expect(iconos).toEqual(['bi-pencil-square', 'bi-person-x', 'bi-x-circle']);
    const flujo = fixture.nativeElement.querySelector('.acciones-visita__flujo') as HTMLElement;
    expect(flujo.querySelector('i')).toBeNull();
  });

  it('emite generarPdf al hacer clic en Generar PDF', async () => {
    const fixture = await crearComponente([PERMISO_VISITA_GESTIONAR]);
    fixture.componentRef.setInput('estado', { codigo: 'pendientevisita' });
    const spy = vi.fn();
    fixture.componentInstance.generarPdf.subscribe(spy);
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    btn.click();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
