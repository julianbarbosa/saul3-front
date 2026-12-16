import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { PedagogiaService } from '../../../core/services/pedagogia.service';
import { ProgramarPedagogia } from './programar-pedagogia';

describe('ProgramarPedagogia', () => {
  let fixture: ComponentFixture<ProgramarPedagogia>;
  let datosInicialesProgramacionPedagogia: ReturnType<typeof vi.fn>;
  let guardarProgramacionPedagogia: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    datosInicialesProgramacionPedagogia = vi.fn().mockReturnValue(
      of({
        success: true,
        message: 'OK',
        data: {
          capacitadores: [{ id: 7903, nombre: 'Pedro A Perez Muriel A' }],
          pedagogias: [
            {
              id: 1,
              tipo: 'Pedagogía',
              nombre: 'Cultura ciudadana',
              descripcion: 'Jornada pedagógica',
            },
          ],
          fechas: [{ fecha: '2026-12-10' }],
        },
      }),
    );
    guardarProgramacionPedagogia = vi
      .fn()
      .mockReturnValue(
        of({ success: true, message: 'Programación creada correctamente.', data: null }),
      );

    await TestBed.configureTestingModule({
      imports: [ProgramarPedagogia],
      providers: [
        provideRouter([]),
        {
          provide: PedagogiaService,
          useValue: {
            datosInicialesProgramacionPedagogia,
            guardarProgramacionPedagogia,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProgramarPedagogia);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('carga los catálogos y fechas del endpoint inicial', () => {
    expect(datosInicialesProgramacionPedagogia).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.textContent).toContain('Cultura ciudadana');
    expect(fixture.nativeElement.textContent).toContain('Pedro A Perez Muriel A');
    expect(
      fixture.nativeElement.querySelector('app-select select option[value="2026-12-10"]'),
    ).toBeTruthy();
  });

  it('presenta los campos con los componentes compartidos', () => {
    const raiz = fixture.nativeElement as HTMLElement;

    expect(raiz.querySelector('form')?.closest('.card')).toBeNull();
    expect(raiz.querySelector('app-page-header h1')?.textContent?.trim()).toBe(
      'Programar Pedagogía',
    );
    expect(raiz.querySelectorAll('app-select')).toHaveLength(6);
    expect(raiz.querySelectorAll('app-input-text')).toHaveLength(2);
    expect(raiz.querySelector('app-textarea')).not.toBeNull();
    expect(raiz.querySelector('app-button button[type="submit"]')).not.toBeNull();
    expect(raiz.querySelector('app-modal-mensaje')).not.toBeNull();
    expect(raiz.querySelector('input#cupo-pedagogia')?.getAttribute('max')).toBe('50');
  });

  it('actualiza duración y fecha desde los select compartidos para generar horarios', () => {
    const raiz = fixture.nativeElement as HTMLElement;
    const selects = raiz.querySelectorAll('app-select select');
    const duracion = selects[0] as HTMLSelectElement;
    const fecha = selects[1] as HTMLSelectElement;

    duracion.value = '60';
    duracion.dispatchEvent(new Event('change'));
    fecha.value = '2026-12-10';
    fecha.dispatchEvent(new Event('change'));

    expect(fixture.componentInstance.formulario.controls.duracion.value).toBe('60');
    expect(fixture.componentInstance.formulario.controls.fecha.value).toBe('2026-12-10');
    expect(fixture.componentInstance.horasDisponibles()[0]).toBe('08:00');
    expect(fixture.componentInstance.horasDisponibles().at(-1)).toBe('19:00');
  });

  it('genera horarios en intervalos de diez minutos según duración y fecha', () => {
    const componente = fixture.componentInstance;
    componente.formulario.controls.duracion.setValue('60');
    componente.formulario.controls.fecha.setValue('2026-12-10');
    componente.consultarHorarios();

    expect(componente.horasDisponibles()[0]).toBe('08:00');
    expect(componente.horasDisponibles()).toContain('08:10');
    expect(componente.horasDisponibles().at(-1)).toBe('19:00');
    expect(componente.horasDisponibles()).toHaveLength(67);
  });

  it('envía la programación seleccionada con sus fechas ISO', () => {
    const componente = fixture.componentInstance;
    componente.formulario.setValue({
      duracion: '60',
      fecha: '2026-12-10',
      hora: '08:00',
      pedagogiaId: '1',
      cupo: 10,
      capacitadorId: '7903',
      modalidad: 'presencial',
      lugar: 'Iglesia de La Ermita',
      observaciones: 'Tener en cuenta documento de identidad',
    });

    componente.guardar();

    expect(guardarProgramacionPedagogia).toHaveBeenCalledWith({
      cupo: 10,
      pedagogia: { id: 1 },
      responsable: { id: 7903 },
      duracion: 60,
      fechaCita: { fecha: '2026-12-10' },
      fechaInicialISO: '2026-12-10T08:00:00-05:00',
      modalidad: 'Presencial',
      lugar: 'Iglesia de La Ermita',
      observaciones: 'Tener en cuenta documento de identidad',
    });
    expect(componente.resultado()?.tipo).toBe('exito');
  });

  it('no envía un cupo superior al máximo aceptado por backend', () => {
    const componente = fixture.componentInstance;
    componente.formulario.setValue({
      duracion: '60',
      fecha: '2026-12-10',
      hora: '08:00',
      pedagogiaId: '1',
      cupo: 51,
      capacitadorId: '7903',
      modalidad: 'presencial',
      lugar: 'Control a Construcciones HOLA',
      observaciones: '',
    });

    componente.guardar();

    expect(componente.formulario.controls.cupo.invalid).toBe(true);
    expect(guardarProgramacionPedagogia).not.toHaveBeenCalled();
  });

  it('no envía un cupo decimal porque el backend requiere un entero', () => {
    const componente = fixture.componentInstance;
    componente.formulario.controls.cupo.setValue(30.5);

    componente.guardar();

    expect(componente.formulario.controls.cupo.invalid).toBe(true);
    expect(guardarProgramacionPedagogia).not.toHaveBeenCalled();
  });

  it('bloquea el botón durante el guardado y limpia el formulario al tener éxito', () => {
    const respuesta = new Subject<{ success: boolean; msg: string }>();
    guardarProgramacionPedagogia.mockReturnValue(respuesta);
    const componente = fixture.componentInstance;
    componente.formulario.setValue({
      duracion: '60',
      fecha: '2026-12-10',
      hora: '08:00',
      pedagogiaId: '1',
      cupo: 10,
      capacitadorId: '7903',
      modalidad: 'presencial',
      lugar: 'Iglesia de La Ermita',
      observaciones: 'Tener en cuenta documento de identidad',
    });
    componente.horasDisponibles.set(['08:00']);

    componente.guardar();
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector(
      'app-button button[type="submit"]',
    ) as HTMLButtonElement;
    expect(componente.guardando()).toBe(true);
    expect(boton.disabled).toBe(true);

    componente.guardar();
    expect(guardarProgramacionPedagogia).toHaveBeenCalledOnce();

    respuesta.next({ success: true, msg: 'Programación creada.' });
    respuesta.complete();
    fixture.detectChanges();

    expect(componente.formulario.getRawValue()).toEqual({
      duracion: '',
      fecha: '',
      hora: '',
      pedagogiaId: '',
      cupo: null,
      capacitadorId: '',
      modalidad: '',
      lugar: '',
      observaciones: '',
    });
    expect(componente.horasDisponibles()).toEqual([]);
    expect(componente.formularioEnviado()).toBe(false);
    expect(componente.guardando()).toBe(false);
  });

  it('no guarda cuando faltan campos requeridos', () => {
    fixture.componentInstance.guardar();

    expect(guardarProgramacionPedagogia).not.toHaveBeenCalled();
    expect(fixture.componentInstance.formularioEnviado()).toBe(true);
  });
});
