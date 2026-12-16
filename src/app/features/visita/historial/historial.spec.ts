import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { HistorialSolicitudVisita } from '../../../core/interfaces/visita.interface';
import { VisitaService } from '../../../core/services/visita.service';
import { HistorialSolicitud, ID_SOLICITUD_HISTORIAL_SESION } from './historial';

const HISTORIAL: HistorialSolicitudVisita = {
  solicitante: {
    tipoIdentificacion: 'CC',
    numeroIdentificacion: '123',
    nombre: 'Ana Pérez',
    direccion: '',
    telefono: '3001234567',
    correo: 'ana@correo.com',
  },
  solicitud: {
    idSolicitud: 20,
    tipo: 'Control Preventivo',
    radicado: '202641730100631402',
    estado: 'Pendiente',
    fechaCreacion: '2026-12-01 08:00:00',
  },
  movimientos: [
    {
      id: 1,
      estadoAnterior: 'Pendiente',
      estadoActual: 'Pendiente por visita',
      comentario: 'Primera línea\nSegunda <b>línea</b>',
      radicado: '20164199800003652',
      funcionario: 'Pedro Pérez',
      fecha: '2026-12-02 09:00:00',
    },
    {
      id: 2,
      estadoAnterior: 'Pendiente por visita',
      estadoActual: 'Pendiente por visita',
      comentario: '',
      radicado: null,
      funcionario: '',
      fecha: '2026-12-03 10:00:00',
    },
  ],
};

describe('HistorialSolicitud', () => {
  let fixture: ComponentFixture<HistorialSolicitud>;
  const visitaService = { consultarHistorialSolicitud: vi.fn() };

  async function crear(): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [HistorialSolicitud],
      providers: [provideRouter([]), { provide: VisitaService, useValue: visitaService }],
    }).compileComponents();
    fixture = TestBed.createComponent(HistorialSolicitud);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    history.replaceState({ idSolicitud: 20 }, '');
  });

  afterEach(() => {
    history.replaceState(null, '');
    sessionStorage.clear();
  });

  it('consulta la solicitud que llega desde la bandeja y la guarda en la sesión', async () => {
    visitaService.consultarHistorialSolicitud.mockReturnValue(
      of({ success: true, data: HISTORIAL }),
    );

    const pantalla = await crear();

    expect(visitaService.consultarHistorialSolicitud).toHaveBeenCalledWith(20);
    expect(sessionStorage.getItem(ID_SOLICITUD_HISTORIAL_SESION)).toBe('20');
    expect(pantalla.textContent).toContain('Ana Pérez');
    expect(pantalla.textContent).toContain('Solicitud Control Preventivo');
    expect(pantalla.querySelectorAll('.historial__movimiento').length).toBe(2);
    const estados = Array.from(pantalla.querySelectorAll('app-etiqueta'), (e) =>
      e.textContent?.trim(),
    );
    expect(estados).toEqual(['Pendiente', 'Pendiente por visita', 'Pendiente por visita']);
  });

  it('muestra los comentarios como texto, nunca como HTML', async () => {
    visitaService.consultarHistorialSolicitud.mockReturnValue(
      of({ success: true, data: HISTORIAL }),
    );

    const pantalla = await crear();
    const comentario = pantalla.querySelector('.historial__comentario') as HTMLElement;

    expect(comentario.querySelector('b')).toBeNull();
    expect(comentario.textContent).toContain('Segunda <b>línea</b>');
  });

  it('arma el enlace a Orfeo solo con radicados de dígitos', async () => {
    visitaService.consultarHistorialSolicitud.mockReturnValue(
      of({ success: true, data: HISTORIAL }),
    );

    const pantalla = await crear();
    const enlaces = Array.from(pantalla.querySelectorAll('a'), (a) => a.getAttribute('href'));

    expect(enlaces).toEqual([
      'https://www.cali.gov.co/aplicaciones/orweb/orweb/principal.php?id=202641730100631402',
      'https://www.cali.gov.co/aplicaciones/orweb/orweb/principal.php?id=20164199800003652',
    ]);
    expect(fixture.componentInstance.urlRadicado('2016-ABC')).toBeNull();
    expect(pantalla.textContent).toContain('Funcionario no registrado');
  });

  it('sin solicitud indicada no consulta y lo avisa', async () => {
    history.replaceState(null, '');

    const pantalla = await crear();

    expect(visitaService.consultarHistorialSolicitud).not.toHaveBeenCalled();
    expect(pantalla.querySelector('app-alerta .alerta-govco--error')?.textContent).toContain(
      'No se indicó la solicitud',
    );
  });

  it('al recargar usa la solicitud guardada en la sesión', async () => {
    history.replaceState(null, '');
    sessionStorage.setItem(ID_SOLICITUD_HISTORIAL_SESION, '20');
    visitaService.consultarHistorialSolicitud.mockReturnValue(
      of({ success: true, data: HISTORIAL }),
    );

    await crear();

    expect(visitaService.consultarHistorialSolicitud).toHaveBeenCalledWith(20);
  });

  it('muestra el mensaje de saul3 si la solicitud no existe y uno claro sin permiso', async () => {
    visitaService.consultarHistorialSolicitud.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 404,
            error: { success: false, msg: 'La solicitud no existe o no tiene visitas.' },
          }),
      ),
    );
    const pantalla = await crear();
    expect(pantalla.querySelector('app-alerta .alerta-govco--error')?.textContent).toContain(
      'La solicitud no existe o no tiene visitas.',
    );

    visitaService.consultarHistorialSolicitud.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403, error: null })),
    );
    TestBed.resetTestingModule();
    const sinPermiso = await crear();
    expect(sinPermiso.querySelector('app-alerta .alerta-govco--error')?.textContent).toContain(
      'No tiene permiso para ver el historial',
    );
  });

  it('«Volver» lleva a Visitas Pendientes', async () => {
    visitaService.consultarHistorialSolicitud.mockReturnValue(
      of({ success: true, data: HISTORIAL }),
    );
    await crear();
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture.componentInstance.volver();

    expect(navegar).toHaveBeenCalledWith(['/visita/listar-visita']);
  });
});
