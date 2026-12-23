import { HttpErrorResponse } from '@angular/common/http';

import { mensajeErrorVisita, mensajeErrorVisitaBlob } from './mensaje-error-visita';

describe('mensajeErrorVisita', () => {
  const base = 'No fue posible firmar la visita.';

  it('muestra el motivo que envía saul3', () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: { success: false, msg: 'Debe asignar barrio y comuna a la visita antes de continuar.' },
    });
    expect(mensajeErrorVisita(error, base)).toBe('Debe asignar barrio y comuna a la visita antes de continuar.');
  });

  it('junta todos los motivos de la validación de Laravel', () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: {
        message: 'El comentario interno no puede superar 5000 caracteres. (and 1 more error)',
        errors: { comentario: ['El comentario interno no puede superar 5000 caracteres.'], otro: ['Dato A.', 'Dato A.'] },
      },
    });
    expect(mensajeErrorVisita(error, base)).toBe('El comentario interno no puede superar 5000 caracteres. Dato A.');
  });

  it('explica las fallas que no llegan a saul3', () => {
    expect(mensajeErrorVisita(new HttpErrorResponse({ status: 0 }), base)).toBe(
      'No fue posible firmar la visita. No hay conexión con el servidor. Revise su conexión e intente de nuevo.',
    );
    expect(mensajeErrorVisita(new HttpErrorResponse({ status: 419 }), base)).toContain('Su sesión venció');
    expect(mensajeErrorVisita(new HttpErrorResponse({ status: 403 }), base)).toContain('No tiene permiso');
    expect(mensajeErrorVisita(new HttpErrorResponse({ status: 503 }), base)).toContain('no respondió a tiempo');
  });

  it('no muestra el «Server Error» en inglés de Laravel ni errores que no son HTTP', () => {
    const reintentar = `${base} Intente de nuevo; si sigue fallando, informe al administrador.`;
    expect(mensajeErrorVisita(new HttpErrorResponse({ status: 500, error: { message: 'Server Error' } }), base)).toBe(
      reintentar,
    );
    expect(mensajeErrorVisita(new Error('x'), base)).toBe(reintentar);
  });

  it('lee el motivo cuando el error llega como Blob (PDF, descargas)', async () => {
    const cuerpo = new Blob([JSON.stringify({ success: false, msg: 'La visita no existe.' })], {
      type: 'application/json',
    });
    expect(await mensajeErrorVisitaBlob(new HttpErrorResponse({ status: 404, error: cuerpo }), base)).toBe(
      'La visita no existe.',
    );
    const html = new Blob(['<html>Gateway Timeout</html>'], { type: 'text/html' });
    expect(await mensajeErrorVisitaBlob(new HttpErrorResponse({ status: 504, error: html }), base)).toContain(
      'no respondió a tiempo',
    );
  });
});
