import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { VisitaCampo } from '../../../core/interfaces/visita.interface';
import { ValidadorImagenService } from '../../../core/services/validador-imagen.service';
import { VisitaService } from '../../../core/services/visita.service';
import { ImagenesVisitaService, puedeEliminarImagenesVisita } from './imagenes-visita.service';

const png = (nombre: string) => new File([new Uint8Array([1])], nombre, { type: 'image/png' });

function campoImagen(valor: string | null = 'guardada.png'): VisitaCampo {
  return {
    id: 1,
    codigo: 'v13_imagen_registro1',
    nombre: 'Imagen registro1',
    tipo: 'imagen',
    label: null,
    dominio: null,
    opciones: null,
    descripcion: null,
    soloLectura: false,
    valor,
  };
}

describe('ImagenesVisitaService', () => {
  let servicio: ImagenesVisitaService;
  let errorValidacion: string | null;
  let descargas: string[];

  beforeEach(() => {
    errorValidacion = null;
    descargas = [];
    TestBed.configureTestingModule({
      providers: [
        ImagenesVisitaService,
        { provide: ValidadorImagenService, useValue: { validar: async () => errorValidacion } },
        {
          provide: VisitaService,
          useValue: {
            descargarDocumento: (nombre: string) => {
              descargas.push(nombre);
              return of(new Blob(['img'], { type: 'image/png' }));
            },
            urlDocumento: (nombre: string) => `http://saul.local/${nombre}`,
          },
        },
      ],
    });
    servicio = TestBed.inject(ImagenesVisitaService);
  });

  it('deja la foto válida como pendiente con su vista previa', async () => {
    const campo = campoImagen(null);
    const foto = png('foto.png');

    expect(await servicio.prepararSeleccion(campo, foto)).toEqual({ estado: 'lista' });
    expect(servicio.archivoPendiente(campo.codigo)).toBe(foto);
    expect(servicio.vistaPrevia(campo.codigo)).toContain('blob:');
    expect(servicio.nombreArchivo(campo)).toBe('foto.png');
  });

  it('devuelve el mensaje del validador y no deja nada pendiente', async () => {
    errorValidacion = 'No es una imagen válida.';
    const campo = campoImagen(null);

    expect(await servicio.prepararSeleccion(campo, png('mala.png'))).toEqual({
      estado: 'error',
      mensaje: 'No es una imagen válida.',
    });
    expect(servicio.archivoPendiente(campo.codigo)).toBeNull();
  });

  it('si llegan dos fotos seguidas, solo queda la última', async () => {
    const campo = campoImagen(null);
    const [primera, segunda] = await Promise.all([
      servicio.prepararSeleccion(campo, png('uno.png')),
      servicio.prepararSeleccion(campo, png('dos.png')),
    ]);

    expect(primera).toEqual({ estado: 'descartada' });
    expect(segunda).toEqual({ estado: 'lista' });
    expect(servicio.archivoPendiente(campo.codigo)?.name).toBe('dos.png');
  });

  it('entrega el archivo para enviar una sola vez y rechaza otras extensiones', async () => {
    const campo = campoImagen(null);
    await servicio.prepararSeleccion(campo, png('foto.png'));

    expect(servicio.archivoParaEnviar(campo.codigo)).toBeInstanceOf(File);
    expect(servicio.archivoParaEnviar(campo.codigo)).toBeNull();

    servicio.envioFallido(campo.codigo);
    expect(servicio.archivoParaEnviar(campo.codigo)).toBeInstanceOf(File);

    await servicio.prepararSeleccion(campo, png('foto.gif'));
    expect(servicio.archivoParaEnviar(campo.codigo)).toEqual({
      error: 'Solo se permiten archivos con extensión PNG, JPEG o JPG.',
    });
  });

  it('al confirmar el guardado usa la vista previa como imagen guardada, sin descargarla', async () => {
    const campo = campoImagen(null);
    const foto = png('editada.png');
    await servicio.prepararSeleccion(campo, foto);
    const vistaPrevia = servicio.vistaPrevia(campo.codigo);

    servicio.confirmarGuardada(campo.codigo, 'servidor.png', foto);
    campo.valor = 'servidor.png';

    expect(servicio.archivoPendiente(campo.codigo)).toBeNull();
    expect(servicio.urlGuardada(campo)).toBe(vistaPrevia);
    expect(descargas).toEqual([]);
  });

  it('descarga la imagen guardada con token una sola vez', async () => {
    const campo = campoImagen('guardada.png');

    expect(servicio.urlGuardada(campo)).toBeNull();
    expect(servicio.urlGuardada(campo)).toBeNull();
    await Promise.resolve();

    expect(descargas).toEqual(['guardada.png']);
    expect(servicio.urlGuardada(campo)).toContain('blob:');
  });

  it('quitar la selección conserva la imagen guardada', async () => {
    const campo = campoImagen('guardada.png');
    await servicio.prepararSeleccion(campo, png('nueva.png'));

    servicio.quitarSeleccion(campo.codigo);

    expect(servicio.archivoPendiente(campo.codigo)).toBeNull();
    expect(servicio.referenciaGuardada(campo)).toBe('guardada.png');
  });

  it('abre el editor con la foto pendiente o con la guardada descargada', async () => {
    const campo = campoImagen('guardada.png');
    await servicio.abrirEditor(campo);
    expect(descargas).toEqual(['guardada.png']);
    expect(servicio.imagenEdicion(campo.codigo)).toBeInstanceOf(Blob);
    expect(servicio.preparandoEdicion()).toBeNull();

    const foto = png('pendiente.png');
    await servicio.prepararSeleccion(campo, foto);
    await servicio.abrirEditor(campo);
    expect(servicio.imagenEdicion(campo.codigo)).toBe(foto);

    servicio.cerrarEditor();
    expect(servicio.imagenEdicion(campo.codigo)).toBeNull();
  });

  it('al confirmar la eliminación vacía el campo', () => {
    const campo = campoImagen('guardada.png');

    servicio.confirmarEliminada(campo, 'guardada.png');

    expect(campo.valor).toBeNull();
    expect(servicio.tieneImagen(campo)).toBe(false);
  });
});

describe('puedeEliminarImagenesVisita (reglas de los botones de estado)', () => {
  const turno = (estado: string, idVisitador: number, gestionar: boolean, revisar: boolean) => ({
    estado,
    idVisitador,
    idUsuario: 7,
    puedeGestionar: gestionar,
    puedeRevisar: revisar,
  });

  it('el visitador asignado puede en Pendiente por visita y Devuelto', () => {
    expect(puedeEliminarImagenesVisita(turno('pendientevisita', 7, true, false))).toBe(true);
    expect(puedeEliminarImagenesVisita(turno(' Devuelto ', 7, true, false))).toBe(true);
  });

  it('otro usuario o sin visita_gestionar no puede en gestión', () => {
    expect(puedeEliminarImagenesVisita(turno('pendientevisita', 99, true, true))).toBe(false);
    expect(puedeEliminarImagenesVisita(turno('devuelto', 7, false, true))).toBe(false);
  });

  it('el revisor puede en Pendiente por verificar', () => {
    expect(puedeEliminarImagenesVisita(turno('pendienteverificar', 99, false, true))).toBe(true);
    expect(puedeEliminarImagenesVisita(turno('pendienteverificar', 7, true, false))).toBe(false);
  });

  it('nadie puede en firma, emitida u otro estado', () => {
    for (const estado of ['preaprobada', 'emitido', '']) {
      expect(puedeEliminarImagenesVisita(turno(estado, 7, true, true))).toBe(false);
    }
  });
});
