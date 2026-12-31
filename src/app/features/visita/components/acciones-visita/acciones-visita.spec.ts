import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { PermisosService } from '../../../../core/services/permisos.service';
import {
  AccionesVisita,
  PERMISO_PASAR_CONTROL_POSTERIOR,
  PERMISO_VISITA_ANULAR_ASIGNACION,
  PERMISO_VISITA_ANULAR_VISITA,
  PERMISO_VISITA_EDITAR_RADICADO,
  PERMISO_VISITA_FIRMAR,
  PERMISO_VISITA_GESTIONAR,
  PERMISO_VISITA_REVISAR,
} from './acciones-visita';

const PERMISOS_ADMINISTRATIVOS = [
  PERMISO_VISITA_EDITAR_RADICADO,
  PERMISO_VISITA_ANULAR_ASIGNACION,
  PERMISO_VISITA_ANULAR_VISITA,
];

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
    // Solo los app-button: el selector de «Estado final de visita» también pinta un <button>.
    return Array.from(fixture.nativeElement.querySelectorAll('app-button button')).map((b: unknown) =>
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
    const fixture = await crearComponente([PERMISO_VISITA_GESTIONAR, ...PERMISOS_ADMINISTRATIVOS]);
    fixture.componentRef.setInput('estado', { codigo: 'pendientevisita' });
    fixture.componentRef.setInput('idVisitador', 42);
    fixture.detectChanges();

    const raiz: HTMLElement = fixture.nativeElement;
    const tarjeta = raiz.querySelector('.acciones-visita__tarjeta') as HTMLElement;
    const flujo = raiz.querySelector('.acciones-visita__flujo') as HTMLElement;

    expect(tarjeta.querySelector('h2')?.textContent?.trim()).toBe('Acciones de la visita');
    // Ícono y texto visible: el nombre del botón es su propio texto.
    const administrativos = Array.from(tarjeta.querySelectorAll('button'));
    expect(administrativos.map((b) => (b.textContent ?? '').trim())).toEqual([
      'Cambiar radicado',
      'Anular asignación',
      'Anular visita',
    ]);
    expect(
      Array.from(flujo.querySelectorAll('button')).map((b) => (b.textContent ?? '').trim()),
    ).toEqual(['Generar PDF', 'Enviar a revisión']);
    expect(flujo.closest('.acciones-visita__tarjeta')).toBeNull();
    // Anular asignación en naranja y anular visita en rojo.
    // Usa el componente app-button: azul, advertencia (naranja) y peligro (rojo).
    expect(administrativos.some((b) => b.classList.contains('ssj-boton--solo-icono'))).toBe(false);
    expect(administrativos.every((b) => b.querySelector('.visually-hidden') === null)).toBe(true);
    expect(administrativos[0].classList).not.toContain('ssj-boton--advertencia');
    expect(administrativos[0].classList).not.toContain('ssj-boton--peligro');
    expect(administrativos[1].classList).toContain('ssj-boton--advertencia');
    expect(administrativos[2].classList).toContain('ssj-boton--peligro');
  });

  it('sin permisos administrativos no muestra el recuadro', async () => {
    const fixture = await crearComponente([PERMISO_VISITA_REVISAR]);
    fixture.componentRef.setInput('estado', { codigo: 'pendienteverificar' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.acciones-visita__tarjeta')).toBeNull();
    expect(textosBotones(fixture)).toEqual(['Generar PDF', 'Devolver', 'Pasar a firma']);
  });

  it('solo los botones del recuadro llevan ícono; los de estado van solo con texto', async () => {
    const fixture = await crearComponente([PERMISO_VISITA_GESTIONAR, ...PERMISOS_ADMINISTRATIVOS]);
    fixture.componentRef.setInput('estado', { codigo: 'pendientevisita' });
    fixture.componentRef.setInput('idVisitador', 42);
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

  function botonPorTexto(fixture: ComponentFixture<AccionesVisita>, texto: string): HTMLButtonElement {
    return Array.from(
      fixture.nativeElement.querySelectorAll('app-button button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => (b.textContent ?? '').trim() === texto) as HTMLButtonElement;
  }

  it('muestra «Estado final de visita» solo a quien firma', async () => {
    const fixture = await crearComponente([PERMISO_VISITA_FIRMAR, PERMISO_VISITA_REVISAR]);
    fixture.componentRef.setInput('estado', { codigo: 'pendienteverificar' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-select')).toBeNull();

    fixture.componentRef.setInput('estado', { codigo: 'preaprobada' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-select')).not.toBeNull();
  });

  it('no emite firmar sin estado final; con estado final emite su id', async () => {
    const fixture = await crearComponente([PERMISO_VISITA_FIRMAR]);
    fixture.componentRef.setInput('estado', { codigo: 'preaprobada' });
    fixture.componentRef.setInput('estadosFinales', [{ id: 7, nombre: 'Con infracción' }]);
    const spy = vi.fn();
    fixture.componentInstance.firmar.subscribe(spy);
    fixture.detectChanges();

    botonPorTexto(fixture, 'Firmar').click();
    expect(spy).not.toHaveBeenCalled();
    expect(fixture.componentInstance.validarEstadoFinal()).toBe(true);

    fixture.componentInstance.idEstadoFinal.set('7');
    botonPorTexto(fixture, 'Firmar').click();
    expect(spy).toHaveBeenCalledWith({ idEstadoFinal: 7, fechaNuevaVisita: null });
  });

  it('la fecha de la nueva visita solo aparece al marcar la casilla y es obligatoria', async () => {
    const fixture = await crearComponente([PERMISO_VISITA_FIRMAR]);
    fixture.componentRef.setInput('estado', { codigo: 'preaprobada' });
    const spy = vi.fn();
    fixture.componentInstance.firmar.subscribe(spy);
    fixture.detectChanges();
    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('app-calendario')).toBeNull();

    const casilla = raiz.querySelector('#requiere-nueva-visita') as HTMLInputElement;
    casilla.click();
    fixture.detectChanges();
    expect(raiz.querySelector('app-calendario')).not.toBeNull();

    fixture.componentInstance.idEstadoFinal.set('7');
    botonPorTexto(fixture, 'Firmar').click();
    expect(spy).not.toHaveBeenCalled();
    expect(fixture.componentInstance.errorFechaNuevaVisita()).toBe(
      'La fecha de la nueva visita es obligatoria.',
    );

    fixture.componentInstance.cambiarFechaNuevaVisita('01/01/2020');
    botonPorTexto(fixture, 'Firmar').click();
    expect(spy).not.toHaveBeenCalled();
    expect(fixture.componentInstance.errorFechaNuevaVisita()).toBe(
      'La fecha no puede ser anterior a hoy.',
    );

    fixture.componentInstance.cambiarFechaNuevaVisita('31/12/2099');
    botonPorTexto(fixture, 'Firmar').click();
    expect(spy).toHaveBeenCalledWith({ idEstadoFinal: 7, fechaNuevaVisita: '2099-12-31' });
  });

  it('al desmarcar la casilla se borra la fecha', async () => {
    const fixture = await crearComponente([PERMISO_VISITA_FIRMAR]);
    fixture.componentRef.setInput('estado', { codigo: 'preaprobada' });
    fixture.detectChanges();
    const casilla = fixture.nativeElement.querySelector('#requiere-nueva-visita') as HTMLInputElement;

    casilla.click();
    fixture.componentInstance.cambiarFechaNuevaVisita('31/12/2099');
    casilla.click();

    expect(fixture.componentInstance.requiereNuevaVisita()).toBe(false);
    expect(fixture.componentInstance.fechaNuevaVisita()).toBe('');
  });

  function textosAdministrativos(fixture: ComponentFixture<AccionesVisita>): string[] {
    return Array.from(
      fixture.nativeElement.querySelectorAll(
        '.acciones-visita__tarjeta button',
      ) as NodeListOf<HTMLButtonElement>,
    ).map((b) => (b.textContent ?? '').trim());
  }

  it('cada acción administrativa sigue su estado del proceso (como saul2)', async () => {
    const fixture = await crearComponente(PERMISOS_ADMINISTRATIVOS);
    const casos: [string, string[]][] = [
      ['pendientevisita', ['Cambiar radicado', 'Anular asignación', 'Anular visita']],
      ['pendienteprogramar', ['Cambiar radicado', 'Anular asignación', 'Anular visita']],
      ['devuelto', ['Cambiar radicado', 'Anular visita']],
      ['pendienteverificar', ['Cambiar radicado', 'Anular visita']],
      ['preaprobada', ['Cambiar radicado', 'Anular visita']],
      ['pendienteporasignar', ['Cambiar radicado', 'Anular visita']],
      ['emitido', []],
      ['anulada', []],
      ['', []],
    ];

    for (const [codigo, esperados] of casos) {
      fixture.componentRef.setInput('estado', { codigo });
      fixture.detectChanges();
      expect(textosAdministrativos(fixture), codigo).toEqual(esperados);
    }
  });

  it('cada acción administrativa exige su propio permiso', async () => {
    const casos: [string, string][] = [
      [PERMISO_VISITA_EDITAR_RADICADO, 'Cambiar radicado'],
      [PERMISO_VISITA_ANULAR_ASIGNACION, 'Anular asignación'],
      [PERMISO_VISITA_ANULAR_VISITA, 'Anular visita'],
    ];
    for (const [permiso, boton] of casos) {
      TestBed.resetTestingModule();
      const fixture = await crearComponente([permiso]);
      fixture.componentRef.setInput('estado', { codigo: 'pendientevisita' });
      fixture.detectChanges();
      // Solo con un permiso administrativo ya se ve la sección, con su botón y el PDF.
      expect(textosAdministrativos(fixture)).toEqual([boton]);
      expect(textosBotones(fixture)).toEqual([boton, 'Generar PDF']);
    }
  });

  it('«Pasar a control posterior» solo en control preventivo, pendiente por visita y con permiso', async () => {
    const BOTON = 'Pasar a control posterior';
    const fixture = await crearComponente([PERMISO_PASAR_CONTROL_POSTERIOR]);
    const casos: [string | null, string, boolean][] = [
      ['control_preventivo', 'pendientevisita', true],
      ['control_posterior', 'pendientevisita', false],
      [null, 'pendientevisita', false],
      ['control_preventivo', 'pendienteprogramar', false],
      ['control_preventivo', 'devuelto', false],
      ['control_preventivo', 'preaprobada', false],
      ['control_preventivo', 'emitido', false],
    ];
    for (const [tipo, codigo, visible] of casos) {
      fixture.componentRef.setInput('codigoTipoVisita', tipo);
      fixture.componentRef.setInput('estado', { codigo });
      fixture.detectChanges();
      expect(textosBotones(fixture).includes(BOTON), `${tipo} / ${codigo}`).toBe(visible);
    }

    fixture.componentRef.setInput('codigoTipoVisita', 'control_preventivo');
    fixture.componentRef.setInput('estado', { codigo: 'pendientevisita' });
    const pasar = vi.fn();
    fixture.componentInstance.pasarControlPosterior.subscribe(pasar);
    fixture.detectChanges();
    botonPorTexto(fixture, BOTON).click();
    expect(pasar).toHaveBeenCalledTimes(1);

    fixture.componentRef.setInput('modoObservacion', true);
    fixture.detectChanges();
    expect(textosBotones(fixture)).not.toContain(BOTON);

    TestBed.resetTestingModule();
    const sinPermiso = await crearComponente(PERMISOS_ADMINISTRATIVOS);
    sinPermiso.componentRef.setInput('codigoTipoVisita', 'control_preventivo');
    sinPermiso.componentRef.setInput('estado', { codigo: 'pendientevisita' });
    sinPermiso.detectChanges();
    expect(textosBotones(sinPermiso)).not.toContain(BOTON);
  });

  it('en modo observación no muestra acciones administrativas', async () => {
    const fixture = await crearComponente(PERMISOS_ADMINISTRATIVOS);
    fixture.componentRef.setInput('estado', { codigo: 'pendientevisita' });
    fixture.componentRef.setInput('modoObservacion', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.acciones-visita__tarjeta')).toBeNull();
  });

  it('emite enviarRevision, devolver y pasarFirma', async () => {
    const fixture = await crearComponente([PERMISO_VISITA_REVISAR]);
    fixture.componentRef.setInput('estado', { codigo: 'pendienteverificar' });
    const devolver = vi.fn();
    const pasarFirma = vi.fn();
    fixture.componentInstance.devolver.subscribe(devolver);
    fixture.componentInstance.pasarFirma.subscribe(pasarFirma);
    fixture.detectChanges();

    botonPorTexto(fixture, 'Devolver').click();
    botonPorTexto(fixture, 'Pasar a firma').click();
    expect(devolver).toHaveBeenCalledTimes(1);
    expect(pasarFirma).toHaveBeenCalledTimes(1);
  });
});
