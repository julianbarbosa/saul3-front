import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { VisitaCampo } from '../../../core/interfaces/visita.interface';
import { ValidadorImagenService } from '../../../core/services/validador-imagen.service';
import { VisitaService } from '../../../core/services/visita.service';

/** Extensiones que acepta saul3 para las imágenes del formulario. */
const EXTENSIONES_IMAGEN = ['png', 'jpeg', 'jpg'];

/** Resultado de validar una foto elegida o editada antes de enviarla. */
export type ResultadoSeleccion =
  | { estado: 'lista' }
  | { estado: 'error'; mensaje: string }
  /** Mientras se validaba llegó otra foto para el mismo campo: esta se descarta. */
  | { estado: 'descartada' };

/**
 * Imágenes de los campos del formulario de una visita: foto elegida (pendiente de guardar),
 * vista previa, imágenes guardadas descargadas con token, imagen abierta en el editor y
 * la que se pidió eliminar.
 *
 * Solo guarda el estado de las imágenes en pantalla. Validar el campo (solo lectura, turno),
 * guardar en saul3 y mostrar errores lo hace `Gestion`.
 *
 * Se provee en `Gestion` (no en root): cada pantalla de gestión tiene su propio estado y
 * al cerrarla se liberan las URL blob:.
 */
@Injectable()
export class ImagenesVisitaService {
  private readonly visitaService = inject(VisitaService);
  private readonly validadorImagen = inject(ValidadorImagenService);

  /** Código del campo que se está editando y la imagen cargada en el editor. */
  readonly edicion = signal<{ codigo: string; imagen: Blob } | null>(null);
  /** Código del campo cuya imagen guardada se está descargando para editar. */
  readonly preparandoEdicion = signal<string | null>(null);
  /** Campo cuya imagen se pidió eliminar; mientras no sea null se muestra la confirmación. */
  readonly porEliminar = signal<VisitaCampo | null>(null);
  /** Código del campo cuya imagen se está eliminando en saul3. */
  readonly eliminando = signal<string | null>(null);

  /** Foto elegida o editada que todavía no confirma saul3, con su URL blob: de vista previa. */
  private readonly pendientes = new Map<string, { file: File; vistaPrevia: string }>();
  /** Último archivo enviado por campo: evita enviarlo dos veces (blur + change). */
  private readonly enviados = new Map<string, File>();
  /** Última selección por campo: si llega otra mientras se valida, la anterior se descarta. */
  private readonly seleccionEnCurso = new Map<string, number>();
  private readonly noDisponibles = new Set<string>();
  /** Imágenes guardadas descargadas con token (nombre → URL blob: o ruta directa). */
  private readonly guardadas = signal(new Map<string, string | null>());
  private readonly descargando = new Set<string>();

  // ------------------------------------------------------------- consulta

  /** Nombre del archivo guardado en el campo, o null si no tiene. */
  referenciaGuardada(campo: VisitaCampo): string | null {
    if (typeof campo.valor !== 'string') {
      return null;
    }
    const nombre = campo.valor.trim();
    return nombre && nombre !== 'null' ? nombre : null;
  }

  nombreArchivo(campo: VisitaCampo): string {
    return (
      this.archivoPendiente(campo.codigo)?.name ||
      this.referenciaGuardada(campo) ||
      'Ningún archivo seleccionado'
    );
  }

  archivoPendiente(codigo: string): File | null {
    return this.pendientes.get(codigo)?.file ?? null;
  }

  vistaPrevia(codigo: string): string | null {
    return this.pendientes.get(codigo)?.vistaPrevia ?? null;
  }

  /** El campo tiene una foto nueva o una guardada. */
  tieneImagen(campo: VisitaCampo): boolean {
    return this.archivoPendiente(campo.codigo) !== null || this.referenciaGuardada(campo) !== null;
  }

  /** URL para mostrar la imagen guardada. La primera vez la descarga con token y devuelve null. */
  urlGuardada(campo: VisitaCampo): string | null {
    const nombre = this.referenciaGuardada(campo);
    if (!nombre) {
      return null;
    }
    const descargadas = this.guardadas();
    if (descargadas.has(nombre)) {
      return descargadas.get(nombre) ?? null;
    }
    this.descargar(campo.codigo, nombre);
    return null;
  }

  noDisponible(codigo: string): boolean {
    return this.noDisponibles.has(codigo);
  }

  marcarNoDisponible(codigo: string): void {
    this.noDisponibles.add(codigo);
  }

  imagenEdicion(codigo: string): Blob | null {
    const edicion = this.edicion();
    return edicion?.codigo === codigo ? edicion.imagen : null;
  }

  // -------------------------------------------------------- foto elegida

  /** Valida la foto y la deja como pendiente, con su vista previa. */
  async prepararSeleccion(campo: VisitaCampo, archivo: File): Promise<ResultadoSeleccion> {
    const seleccion = (this.seleccionEnCurso.get(campo.codigo) ?? 0) + 1;
    this.seleccionEnCurso.set(campo.codigo, seleccion);

    const error = await this.validadorImagen.validar(archivo);
    if (this.seleccionEnCurso.get(campo.codigo) !== seleccion) {
      return { estado: 'descartada' };
    }
    if (error) {
      return { estado: 'error', mensaje: error };
    }

    this.quitarSeleccion(campo.codigo);
    this.pendientes.set(campo.codigo, { file: archivo, vistaPrevia: URL.createObjectURL(archivo) });
    return { estado: 'lista' };
  }

  /**
   * Archivo pendiente para enviar a saul3, o un mensaje de error si su extensión no se permite.
   * Devuelve null si no hay nada que enviar (sin foto o ya enviada) y lo marca como enviado.
   */
  archivoParaEnviar(codigo: string): File | { error: string } | null {
    const archivo = this.archivoPendiente(codigo);
    if (!archivo) {
      return null;
    }
    const partes = archivo.name.split('.');
    const extension = partes.length > 1 ? (partes.pop()?.toLowerCase() ?? '') : '';
    if (!EXTENSIONES_IMAGEN.includes(extension)) {
      return { error: 'Solo se permiten archivos con extensión PNG, JPEG o JPG.' };
    }
    if (this.enviados.get(codigo) === archivo) {
      return null;
    }
    this.enviados.set(codigo, archivo);
    return archivo;
  }

  /** saul3 no guardó el archivo: se podrá volver a enviar. */
  envioFallido(codigo: string): void {
    this.enviados.delete(codigo);
  }

  /**
   * saul3 guardó la foto con `nombre`. La vista previa que ya está en pantalla pasa a ser la
   * imagen guardada, así se ve de una vez sin volver a descargarla desde SAUL 2.
   */
  confirmarGuardada(codigo: string, nombre: string, archivo: File): void {
    this.noDisponibles.delete(codigo);
    const pendiente = this.pendientes.get(codigo);
    if (pendiente?.file === archivo) {
      this.pendientes.delete(codigo);
      this.enviados.delete(codigo);
      this.descargando.delete(nombre);
      this.guardadas.update((mapa) => new Map(mapa).set(nombre, pendiente.vistaPrevia));
      return;
    }
    this.quitarSeleccion(codigo);
  }

  /** «Quitar selección»: descarta la foto pendiente; la guardada se conserva. */
  quitarSeleccion(codigo: string): void {
    const pendiente = this.pendientes.get(codigo);
    if (pendiente) {
      URL.revokeObjectURL(pendiente.vistaPrevia);
      this.pendientes.delete(codigo);
    }
    this.enviados.delete(codigo);
  }

  // ------------------------------------------------------------- editor

  /**
   * Imagen para el editor: la recién elegida o, si no hay, la guardada (se descarga como Blob).
   * La original nunca se modifica. Lanza error si no se pudo descargar.
   */
  async abrirEditor(campo: VisitaCampo): Promise<void> {
    const pendiente = this.archivoPendiente(campo.codigo);
    if (pendiente) {
      this.edicion.set({ codigo: campo.codigo, imagen: pendiente });
      return;
    }
    const descarga = this.visitaService.descargarDocumento(this.referenciaGuardada(campo) ?? '');
    if (!descarga) {
      return;
    }
    this.preparandoEdicion.set(campo.codigo);
    try {
      this.edicion.set({ codigo: campo.codigo, imagen: await firstValueFrom(descarga) });
    } finally {
      this.preparandoEdicion.set(null);
    }
  }

  cerrarEditor(): void {
    this.edicion.set(null);
  }

  // ---------------------------------------------------------- eliminar

  /** saul3 vació el campo: se deja de mostrar la imagen y se libera su URL blob:. */
  confirmarEliminada(campo: VisitaCampo, nombre: string): void {
    campo.valor = null;
    this.quitarSeleccion(campo.codigo);
    this.noDisponibles.delete(campo.codigo);
    const url = this.guardadas().get(nombre);
    if (url?.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
    this.guardadas.update((mapa) => {
      const copia = new Map(mapa);
      copia.delete(nombre);
      return copia;
    });
  }

  // ------------------------------------------------------------ liberar

  /** Al cambiar de visita o cerrar la pantalla: libera todas las URL blob:. */
  liberarTodo(): void {
    this.cerrarEditor();
    for (const codigo of [...this.pendientes.keys()]) {
      this.quitarSeleccion(codigo);
    }
    for (const url of this.guardadas().values()) {
      if (url) {
        URL.revokeObjectURL(url);
      }
    }
    this.guardadas.set(new Map());
    this.descargando.clear();
    this.noDisponibles.clear();
    this.porEliminar.set(null);
  }

  private descargar(codigo: string, nombre: string): void {
    if (this.descargando.has(nombre)) {
      return;
    }
    const descarga = this.visitaService.descargarDocumento(nombre);
    if (!descarga) {
      return;
    }
    this.descargando.add(nombre);
    // Fuera del pintado actual para no escribir el signal en medio de él (NG0100).
    queueMicrotask(() =>
      descarga.subscribe({
        next: (blob) => {
          if (!this.descargando.delete(nombre)) {
            return;
          }
          const url = URL.createObjectURL(blob);
          this.guardadas.update((mapa) => new Map(mapa).set(nombre, url));
        },
        error: () => {
          if (!this.descargando.delete(nombre)) {
            return;
          }
          this.marcarNoDisponible(codigo);
          const ruta = this.visitaService.urlDocumento(nombre);
          this.guardadas.update((mapa) => new Map(mapa).set(nombre, ruta));
        },
      }),
    );
  }
}

/** Datos de la visita y del usuario para decidir si se puede eliminar una imagen. */
export interface TurnoEliminarImagen {
  estado: string | null | undefined;
  idVisitador: number | null | undefined;
  idUsuario: number | null | undefined;
  puedeGestionar: boolean;
  puedeRevisar: boolean;
}

/**
 * Reglas de los botones de estado (AccionesVisita) para «Eliminar imagen»:
 * - Pendiente por visita o Devuelto: permiso visita_gestionar y ser el visitador asignado.
 * - Pendiente por verificar: permiso visita_revisar.
 * - Otro estado (en firma, emitida…): nadie.
 */
export function puedeEliminarImagenesVisita(turno: TurnoEliminarImagen): boolean {
  const estado = (turno.estado ?? '').trim().toLowerCase();
  if (estado === 'pendientevisita' || estado === 'devuelto') {
    return (
      turno.puedeGestionar &&
      turno.idUsuario != null &&
      turno.idUsuario === (turno.idVisitador ?? null)
    );
  }
  if (estado === 'pendienteverificar') {
    return turno.puedeRevisar;
  }
  return false;
}
