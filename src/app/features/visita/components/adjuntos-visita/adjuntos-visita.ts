import { HttpErrorResponse } from '@angular/common/http';
import { Component, Input, OnChanges, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { AdjuntoVisita } from '../../../../core/interfaces/visita.interface';
import { VisitaService } from '../../../../core/services/visita.service';
import {
  ArchivoVisible,
  CargaArchivo,
} from '../../../../shared/components/carga-archivo/carga-archivo';
import { ModalMensajeComponent } from '../../../../shared/components/modal-mensaje/modal-mensaje';

/** Mismas reglas del backend (AlmacenarVisitaService): PDF o imagen, máximo 5 MB (límite de SAUL2 al almacenar). */
export const ADJUNTO_EXTENSIONES = ['pdf', 'jpg', 'jpeg', 'png'];
export const ADJUNTO_TAMANO_MAXIMO_BYTES = 5 * 1024 * 1024;
/** Archivos que se pueden elegir de una vez en el componente de carga. */
export const ADJUNTO_CANTIDAD_MAXIMA = 5;

/**
 * Sección «Archivos Adjuntos» de la visita (como en SAUL registrarVisita):
 * cada adjunto se muestra una sola vez, en las tarjetas del componente de carga.
 * Pulsar la tarjeta descarga; la papelera elimina. En modo observación solo se descarga.
 */
@Component({
  selector: 'app-adjuntos-visita',
  imports: [CargaArchivo, ModalMensajeComponent],
  templateUrl: './adjuntos-visita.html',
  styleUrl: './adjuntos-visita.css',
})
export class AdjuntosVisita implements OnChanges {
  private readonly visitaService = inject(VisitaService);

  @Input({ required: true }) idVisita!: number;
  /** Modo observación: no se sube ni se elimina. */
  @Input() bloqueado = false;

  readonly extensiones = ADJUNTO_EXTENSIONES;
  readonly pesoMaximo = ADJUNTO_TAMANO_MAXIMO_BYTES;
  readonly cantidadMaxima = ADJUNTO_CANTIDAD_MAXIMA;
  readonly adjuntos = signal<AdjuntoVisita[]>([]);
  readonly mensajeError = signal('');
  readonly adjuntoPorEliminar = signal<AdjuntoVisita | null>(null);

  ngOnChanges(): void {
    this.cargar();
  }

  cargar(): void {
    this.visitaService.listarAdjuntos(this.idVisita).subscribe({
      next: (adjuntos) => this.adjuntos.set(adjuntos),
      error: () => this.mensajeError.set('No se pudieron consultar los archivos adjuntos.'),
    });
  }

  nombre(adjunto: AdjuntoVisita): string {
    return adjunto.nombreOriginal || adjunto.archivo;
  }

  /** Las tarjetas salen de esta lista. El componente no guarda otra copia. */
  tarjetas(): ArchivoVisible[] {
    return this.adjuntos().map((adjunto) => ({
      id: adjunto.idVisitaXDocumento,
      nombre: this.nombre(adjunto),
    }));
  }

  readonly abrir = (id: string | number): void => {
    const adjunto = this.adjuntos().find((item) => item.idVisitaXDocumento === id);
    if (adjunto) {
      this.descargar(adjunto);
    }
  };

  readonly pedirQuitar = (id: string | number): void => {
    const adjunto = this.adjuntos().find((item) => item.idVisitaXDocumento === id);
    if (adjunto) {
      this.confirmarEliminar(adjunto);
    }
  };

  /**
   * Lo llama el componente de carga al pulsar «Cargar archivo».
   * Devuelve vacío: la tarjeta visible es la que vuelve del servidor, para no repetir el archivo.
   */
  readonly subir = async (archivos: File[]): Promise<File[]> => {
    if (this.bloqueado) {
      return [];
    }
    for (const archivo of archivos) {
      const error = validarAdjunto(archivo);
      if (error) {
        throw error;
      }
      try {
        const respuesta = await firstValueFrom(this.visitaService.subirAdjunto(this.idVisita, archivo));
        if (!respuesta?.success) {
          throw respuesta?.msg || 'No se pudo subir el archivo.';
        }
      } catch (error) {
        if (typeof error === 'string') {
          throw error;
        }
        throw mensajeDeError(error as HttpErrorResponse, 'No se pudo subir el archivo.');
      }
    }
    this.cargar();
    return [];
  };

  descargar(adjunto: AdjuntoVisita): void {
    const descarga = this.visitaService.descargarDocumento(adjunto.archivo);
    if (!descarga) {
      this.mensajeError.set('El nombre del archivo no es válido.');
      return;
    }
    descarga.subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = adjunto.nombreOriginal || adjunto.archivo;
        enlace.rel = 'noopener';
        enlace.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      },
      error: () => this.mensajeError.set('No se pudo descargar el archivo.'),
    });
  }

  confirmarEliminar(adjunto: AdjuntoVisita): void {
    this.adjuntoPorEliminar.set(adjunto);
  }

  mensajeEliminar(): string {
    const adjunto = this.adjuntoPorEliminar();
    return adjunto ? `¿Desea eliminar el archivo ${this.nombre(adjunto)}?` : '';
  }

  cancelarEliminar(): void {
    this.adjuntoPorEliminar.set(null);
  }

  eliminar(): void {
    const adjunto = this.adjuntoPorEliminar();
    this.adjuntoPorEliminar.set(null);
    if (!adjunto || this.bloqueado) {
      return;
    }

    this.mensajeError.set('');
    this.visitaService.eliminarAdjunto(this.idVisita, adjunto.idVisitaXDocumento).subscribe({
      next: () => this.cargar(),
      error: (error: HttpErrorResponse) =>
        this.mensajeError.set(mensajeDeError(error, 'No se pudo eliminar el archivo.')),
    });
  }
}

/** `null` si el archivo se puede subir; si no, el mensaje para el usuario. El backend valida de nuevo. */
export function validarAdjunto(archivo: File): string | null {
  const extension = archivo.name.includes('.') ? (archivo.name.split('.').pop() ?? '').toLowerCase() : '';
  if (!ADJUNTO_EXTENSIONES.includes(extension)) {
    return 'Solo se permiten archivos PDF, JPG, JPEG o PNG.';
  }
  if (archivo.size === 0) {
    return 'El archivo está vacío.';
  }
  if (archivo.size > ADJUNTO_TAMANO_MAXIMO_BYTES) {
    return 'El archivo supera el tamaño máximo de 5 MB.';
  }
  return null;
}

/** Mensaje del backend (`msg` de saul3 o `message` de la validación de Laravel). */
function mensajeDeError(error: HttpErrorResponse, porDefecto: string): string {
  return error.error?.msg || error.error?.message || porDefecto;
}
