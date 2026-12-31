import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { VisitaService } from '../../../core/services/visita.service';
import {
  AccionesAdministrativasVisitaService,
  errorMotivo,
  errorRadicado,
} from './acciones-administrativas-visita.service';

describe('AccionesAdministrativasVisitaService', () => {
  let servicio: AccionesAdministrativasVisitaService;
  const visitaService = {
    cambiarRadicado: vi.fn(),
    anularAsignacion: vi.fn(),
    pasarControlPosterior: vi.fn(),
    anularVisita: vi.fn(),
  };
  const MOTIVO = 'Solicitud duplicada de la 4521';

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        AccionesAdministrativasVisitaService,
        { provide: VisitaService, useValue: visitaService },
      ],
    });
    servicio = TestBed.inject(AccionesAdministrativasVisitaService);
  });

  it('valida el radicado: solo números, de 16 a 18 dígitos', () => {
    expect(errorRadicado('2016413230179641')).toBe('');
    expect(errorRadicado(' 20164199800003652 ')).toBe('');
    expect(errorRadicado('202641998000036521')).toBe('');
    expect(errorRadicado('')).toBe('Debe escribir el número de radicado.');
    for (const invalido of ['201641998000036', '2016419980000365210', '2016419980000365A']) {
      expect(errorRadicado(invalido)).toContain('de 16 a 18 dígitos');
    }
  });

  it('valida el motivo: obligatorio, de 10 a 1000 caracteres', () => {
    expect(errorMotivo(MOTIVO)).toBe('');
    expect(errorMotivo('   ')).toBe('Debe escribir el motivo.');
    expect(errorMotivo('corto')).toContain('al menos 10');
    expect(errorMotivo('a'.repeat(1001))).toContain('1000');
  });

  it('«Cambiar radicado» arranca con el radicado actual y sin motivo', () => {
    servicio.motivo.set('quedó de antes');
    servicio.pedir('cambiar-radicado', ' 20164199800003652 ');

    expect(servicio.configuracion()?.pideRadicado).toBe(true);
    expect(servicio.radicado()).toBe('20164199800003652');
    expect(servicio.motivo()).toBe('');
    expect(servicio.validar()).toBe(false);

    servicio.cancelar();
    expect(servicio.configuracion()).toBeNull();
  });

  it('sin motivo no llama a saul3 y deja el modal abierto con los campos en rojo', async () => {
    servicio.pedir('anular-visita');

    expect(await servicio.confirmar(15)).toBeNull();
    expect(visitaService.anularVisita).not.toHaveBeenCalled();
    expect(servicio.validar()).toBe(true);
    expect(servicio.configuracion()?.titulo).toBe('Anular visita');
  });

  it('cambia el radicado, cierra el modal y no vuelve a la bandeja', async () => {
    visitaService.cambiarRadicado.mockReturnValue(
      of({ success: true, msg: 'El radicado de la solicitud quedó en 20164199800003653.' }),
    );
    servicio.pedir('cambiar-radicado', '20164199800003652');
    servicio.radicado.set('20164199800003653');
    servicio.motivo.set(`  ${MOTIVO}  `);

    const resultado = await servicio.confirmar(15);

    expect(visitaService.cambiarRadicado).toHaveBeenCalledWith(15, '20164199800003653', MOTIVO);
    expect(resultado).toEqual({
      exito: true,
      mensaje: 'El radicado de la solicitud quedó en 20164199800003653.',
      vuelveABandeja: false,
    });
    expect(servicio.configuracion()).toBeNull();
    expect(servicio.ejecutando()).toBe(false);
  });

  it('al anular la asignación o la visita, vuelve a la bandeja', async () => {
    visitaService.anularAsignacion.mockReturnValue(
      of({ success: true, msg: 'Pendiente por asignar' }),
    );
    visitaService.anularVisita.mockReturnValue(of({ success: true, msg: 'Anulada' }));

    servicio.pedir('anular-asignacion');
    servicio.motivo.set(MOTIVO);
    expect((await servicio.confirmar(15))?.vuelveABandeja).toBe(true);
    expect(visitaService.anularAsignacion).toHaveBeenCalledWith(15, MOTIVO);

    servicio.pedir('anular-visita');
    servicio.motivo.set(MOTIVO);
    expect((await servicio.confirmar(15))?.vuelveABandeja).toBe(true);
    expect(visitaService.anularVisita).toHaveBeenCalledWith(15, MOTIVO);
  });

  it('pasa a control posterior sin pedir motivo y vuelve a la bandeja', async () => {
    visitaService.pasarControlPosterior.mockReturnValue(
      of({ success: true, msg: 'La visita se cambió a control posterior.' }),
    );
    servicio.pedir('pasar-control-posterior');
    expect(servicio.configuracion()?.pideMotivo).toBe(false);
    expect(visitaService.pasarControlPosterior).not.toHaveBeenCalled();

    expect(await servicio.confirmar(15)).toEqual({
      exito: true,
      mensaje: 'La visita se cambió a control posterior.',
      vuelveABandeja: true,
    });
    expect(visitaService.pasarControlPosterior).toHaveBeenCalledWith(15);
  });

  it('muestra el mensaje de saul3 cuando la acción no se permite', async () => {
    visitaService.anularAsignacion.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { success: false, msg: 'La visita no tiene un visitador asignado.' },
          }),
      ),
    );
    servicio.pedir('anular-asignacion');
    servicio.motivo.set(MOTIVO);

    const resultado = await servicio.confirmar(15);

    expect(resultado).toEqual({
      exito: false,
      mensaje: 'La visita no tiene un visitador asignado.',
      vuelveABandeja: false,
    });
    expect(servicio.configuracion()).toBeNull();
  });

  it('sin permiso muestra un mensaje claro', async () => {
    visitaService.anularVisita.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403, error: null })),
    );
    servicio.pedir('anular-visita');
    servicio.motivo.set(MOTIVO);

    expect((await servicio.confirmar(15))?.mensaje).toContain('No tiene permiso para esta acción.');
  });
});
