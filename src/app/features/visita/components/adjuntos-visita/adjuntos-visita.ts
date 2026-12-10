import { HttpErrorResponse } from '@angular/common/http';
import { Component, Input, OnChanges, inject, signal } from '@angular/core';

import { AdjuntoVisita } from '../../../../core/interfaces/visita.interface';
import { VisitaService } from '../../../../core/services/visita.service';
import { Button } from '../../../../shared/components/button/button';
import { ModalMensajeComponent } from '../../../../shared/components/modal-mensaje/modal-mensaje';

/** Mismas reglas del backend (AlmacenarVisitaService): PDF o imagen, máximo 5 MB (límite de SAUL2 al almacenar). */
export const ADJUNTO_EXTENSIONES = ['pdf', 'jpg', 'jpeg', 'png'];
export const ADJUNTO_TAMANO_MAXIMO_BYTES = 5 * 1024 * 1024;
export const ADJUNTO_ACCEPT = '.pdf,.jpg,.jpeg,.png';

/**
 * Sección «Archivos Adjuntos» de la visita (como en SAUL registrarVisita):
 * lista «Adjunto {id} - {nombre}» con Descargar / Eliminar y un selector para subir otro.
 * En modo observación solo se puede descargar.
 */
@Component({
  selector: 'app-adjuntos-visita',
  imports: [Button, ModalMensajeComponent],
  templateUrl: './adjuntos-visita.html',
  styleUrl: './adjuntos-visita.css',
})
export class AdjuntosVisita implements OnChanges {
  private readonly visitaService = inject(VisitaService);

  @Input({ required: true }) idVisita!: number;
  /** Modo observación: no se sube ni se elimina. */
  @Input() bloqueado = false;

  readonly accept = ADJUNTO_ACCEPT;
  readonly adjuntos = signal<AdjuntoVisita[]>([]);
  readonly subiendo = signal(false);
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
    return `Adjunto ${adjunto.idVisitaXDocumento} - ${adjunto.nombreOriginal || adjunto.archivo}`;
  }

  onArchivoSeleccionado(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = ''; // Permite volver a elegir el mismo archivo.
    if (!archivo || this.bloqueado) {
      return;
    }

    const error = validarAdjunto(archivo);
    if (error) {
      this.mensajeError.set(error);
      return;
    }

    this.mensajeError.set('');
    this.subiendo.set(true);
    this.visitaService.subirAdjunto(this.idVisita, archivo).subscribe({
      next: (respuesta) => {
        this.subiendo.set(false);
        if (!respuesta?.success) {
          this.mensajeError.set(respuesta?.msg || 'No se pudo subir el archivo.');
          return;
        }
        this.cargar();
      },
      error: (error: HttpErrorResponse) => {
        this.subiendo.set(false);
        this.mensajeError.set(mensajeDeError(error, 'No se pudo subir el archivo.'));
      },
    });
  }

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
    return adjunto ? `¿Desea eliminar el ${this.nombre(adjunto)}?` : '';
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
