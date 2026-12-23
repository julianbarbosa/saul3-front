import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { VisitaDetalle } from '../../../core/interfaces/visita.interface';
import { PermisosService } from '../../../core/services/permisos.service';
import { VisitaService } from '../../../core/services/visita.service';
import { CambioEstadoVisitaService } from './cambio-estado-visita.service';

describe('CambioEstadoVisitaService', () => {
  let servicio: CambioEstadoVisitaService;
  const visitaService = {
    cambiarEstado: vi.fn(),
    listarEstadosFinales: vi.fn(),
  };
  const permisos = { tiene: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        CambioEstadoVisitaService,
        { provide: VisitaService, useValue: visitaService },
        { provide: PermisosService, useValue: permisos },
      ],
    });
    servicio = TestBed.inject(CambioEstadoVisitaService);
  });

  it('pide confirmación y avisa la fecha de la nueva visita al firmar', () => {
    servicio.pedir('firmar', { idEstadoFinal: 3, fechaNuevaVisita: '2026-12-20' });

    expect(servicio.confirmacionCambioEstado()?.boton).toBe('Firmar');
    expect(servicio.confirmacionCambioEstado()?.mensaje).toContain('20/12/2026');

    servicio.cancelar();
    expect(servicio.confirmacionCambioEstado()).toBeNull();
  });

  it('al ejecutar envía el comentario sin espacios, lo limpia y avisa el mensaje de saul3', async () => {
    visitaService.cambiarEstado.mockReturnValue(of({ success: true, msg: 'Enviada a revisión' }));
    servicio.comentarioInterno.set('  Revisar fotos  ');
    servicio.pedir('enviar-revision', null);
    const pendiente = servicio.tomarConfirmado();
    const avisos: string[] = [];

    const error = await servicio.ejecutar(15, pendiente!, async (mensaje) => {
      avisos.push(mensaje);
      expect(servicio.cambiandoEstado()).toBe(true);
    });

    expect(error).toBeNull();
    expect(visitaService.cambiarEstado).toHaveBeenCalledWith(
      15,
      'enviar-revision',
      'Revisar fotos',
      null,
    );
    expect(avisos).toEqual(['Enviada a revisión']);
    expect(servicio.comentarioInterno()).toBe('');
    expect(servicio.cambiandoEstado()).toBe(false);
    expect(servicio.cambioEstadoPorConfirmar()).toBeNull();
  });

  it('si saul3 rechaza el cambio devuelve su mensaje y conserva el comentario', async () => {
    visitaService.cambiarEstado.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({ status: 422, error: { msg: 'Debe asignar barrio y comuna.' } }),
      ),
    );
    servicio.comentarioInterno.set('No borrar');
    const alTerminar = vi.fn();

    const error = await servicio.ejecutar(15, { accion: 'devolver', firma: null }, alTerminar);

    expect(error).toBe('Debe asignar barrio y comuna.');
    expect(alTerminar).not.toHaveBeenCalled();
    expect(servicio.comentarioInterno()).toBe('No borrar');
    expect(servicio.cambiandoEstado()).toBe(false);
  });

  it('sin mensaje de saul3 usa uno de permiso (403) o uno genérico', async () => {
    visitaService.cambiarEstado.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 403 })),
    );
    expect(await servicio.ejecutar(1, { accion: 'firmar', firma: null }, vi.fn())).toBe(
      'No fue posible firmar la visita. No tiene permiso para esta acción.',
    );

    visitaService.cambiarEstado.mockReturnValueOnce(of({ success: false }));
    expect(await servicio.ejecutar(1, { accion: 'firmar', firma: null }, vi.fn())).toBe(
      'No fue posible firmar la visita.',
    );
  });

  it('al firmar dice por qué no se pudo: validación, bloqueo, sesión o servidor sin respuesta', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const firma = { idEstadoFinal: 0, fechaNuevaVisita: null };
    const firmar = (error: HttpErrorResponse) => {
      visitaService.cambiarEstado.mockReturnValueOnce(throwError(() => error));
      return servicio.ejecutar(1, { accion: 'firmar', firma }, vi.fn());
    };

    expect(
      await firmar(
        new HttpErrorResponse({
          status: 422,
          error: {
            message: 'El estado final de la visita es obligatorio. (and 1 more error)',
            errors: {
              idEstadoFinal: ['El estado final de la visita es obligatorio.'],
              fechaNuevaVisita: ['La fecha de la nueva visita no puede ser anterior a hoy.'],
            },
          },
        }),
      ),
    ).toBe(
      'El estado final de la visita es obligatorio. La fecha de la nueva visita no puede ser anterior a hoy.',
    );

    const bloqueo =
      'No fue posible firmar la visita. Otra persona está modificando esta visita en este momento. Espere unos segundos e intente de nuevo.';
    expect(await firmar(new HttpErrorResponse({ status: 409, error: { success: false, msg: bloqueo } }))).toBe(bloqueo);

    expect(await firmar(new HttpErrorResponse({ status: 401 }))).toBe(
      'No fue posible firmar la visita. Su sesión venció. Vuelva a iniciar sesión e intente de nuevo.',
    );
    expect(await firmar(new HttpErrorResponse({ status: 504 }))).toContain(
      'revise si la acción quedó hecha antes de repetirla',
    );
    expect(await firmar(new HttpErrorResponse({ status: 500, error: { message: 'Server Error' } }))).toBe(
      'No fue posible firmar la visita. Intente de nuevo; si sigue fallando, informe al administrador.',
    );
  });

  it('mientras hay un cambio en curso no abre otra confirmación', () => {
    servicio.cambiandoEstado.set(true);
    servicio.pedir('devolver', null);
    expect(servicio.cambioEstadoPorConfirmar()).toBeNull();
  });

  it('consulta los estados finales solo en «preaprobada» y si el usuario puede firmar', () => {
    const visita = (codigo: string) => ({ estado: { codigo } }) as VisitaDetalle;
    visitaService.listarEstadosFinales.mockReturnValue(of([{ id: 1, nombre: 'Cumple' }]));

    permisos.tiene.mockReturnValue(false);
    servicio.cargarEstadosFinales(visita('preaprobada'), vi.fn());
    permisos.tiene.mockReturnValue(true);
    servicio.cargarEstadosFinales(visita('pendiente'), vi.fn());
    expect(visitaService.listarEstadosFinales).not.toHaveBeenCalled();

    servicio.cargarEstadosFinales(visita(' PreAprobada '), vi.fn());
    expect(servicio.estadosFinales()).toEqual([{ id: 1, nombre: 'Cumple' }]);
  });

  it('si no carga los estados finales avisa con un mensaje', () => {
    permisos.tiene.mockReturnValue(true);
    visitaService.listarEstadosFinales.mockReturnValue(throwError(() => new Error('caída')));
    const alFallar = vi.fn();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    servicio.cargarEstadosFinales({ estado: { codigo: 'preaprobada' } } as VisitaDetalle, alFallar);

    expect(alFallar).toHaveBeenCalledWith(
      'No se pudo cargar la lista «Estado final de visita». Intente de nuevo; si sigue fallando, informe al administrador.',
    );
  });
});
