import {
  Component,
  EventEmitter,
  HostListener,
  Input,
  Output,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

import { Button, VarianteBoton } from '../button/button';

export type ModalMensajeVariante =
  | 'info'
  | 'confirmacion'
  | 'exito'
  | 'error'
  | 'advertencia'
  | 'contenido';

/**
 * Modal de mensaje.
 * Las variantes de alerta van centradas, con icono de contorno.
 * `contenido` va alineado a la izquierda, con cierre, título y subtítulo.
 */
@Component({
  selector: 'app-modal-mensaje',
  imports: [NgTemplateOutlet, Button],
  templateUrl: './modal-mensaje.html',
  styleUrl: './modal-mensaje.css',
})
export class ModalMensajeComponent {
  @Input() visible = false;
  @Input() titulo = 'Mensaje';
  /** Solo se muestra en la variante `contenido`. */
  @Input() subtitulo = '';
  @Input() mensaje = '';
  /** `info` se trata como `confirmacion` (retrocompatibilidad). */
  @Input() variante: ModalMensajeVariante = 'info';
  @Input() etiquetaBoton = 'Aceptar';
  /** Si viene vacío, solo se muestra el botón principal. */
  @Input() etiquetaBotonSecundario = '';
  /** Color del botón secundario (la acción); por defecto azul, como antes. */
  @Input() varianteBotonSecundario: VarianteBoton = 'primario';

  @Output() cerrar = new EventEmitter<void>();
  @Output() accionSecundaria = new EventEmitter<void>();

  readonly idTitulo = `modal-mensaje-titulo-${Math.random().toString(36).slice(2, 9)}`;

  esContenido(): boolean {
    return this.variante === 'contenido';
  }

  varianteEfectiva(): Exclude<ModalMensajeVariante, 'info' | 'contenido'> {
    return this.variante === 'info' || this.variante === 'contenido' ? 'confirmacion' : this.variante;
  }

  claseTitulo(): string {
    const map: Record<Exclude<ModalMensajeVariante, 'info' | 'contenido'>, string> = {
      confirmacion: 'confirmation-govco',
      exito: 'success-govco',
      error: 'error-govco',
      advertencia: 'warning-govco',
    };
    return map[this.varianteEfectiva()];
  }

  claseIcono(): string {
    const map: Record<Exclude<ModalMensajeVariante, 'info' | 'contenido'>, string> = {
      confirmacion: 'modal-confirmation-icon',
      exito: 'modal-success-icon',
      error: 'modal-error-icon',
      advertencia: 'modal-warning-icon',
    };
    return map[this.varianteEfectiva()];
  }

  iconoBootstrap(): string {
    const map: Record<Exclude<ModalMensajeVariante, 'info' | 'contenido'>, string> = {
      confirmacion: 'bi-info-circle',
      exito: 'bi-check-circle',
      error: 'bi-x-circle',
      advertencia: 'bi-exclamation-circle',
    };
    return map[this.varianteEfectiva()];
  }

  get conBotonSecundario(): boolean {
    return this.etiquetaBotonSecundario.trim().length > 0;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.visible) {
      this.solicitarCierre();
    }
  }

  solicitarCierre(): void {
    this.cerrar.emit();
  }

  solicitarSecundaria(): void {
    this.accionSecundaria.emit();
  }
}