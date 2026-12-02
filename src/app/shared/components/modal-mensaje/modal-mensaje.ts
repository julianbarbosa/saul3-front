import {
  Component,
  EventEmitter,
  HostListener,
  Input,
  Output,
} from '@angular/core';

export type ModalMensajeVariante = 'info' | 'confirmacion' | 'exito' | 'error' | 'advertencia';

/** Popup Gov.co para mensajes de operación (confirmación, éxito, error o advertencia). */
@Component({
  selector: 'app-modal-mensaje',
  imports: [],
  templateUrl: './modal-mensaje.html',
  styleUrl: './modal-mensaje.css',
})
export class ModalMensajeComponent {
  @Input() visible = false;
  @Input() titulo = 'Mensaje';
  @Input() mensaje = '';
  /** `info` se trata como `confirmacion` (retrocompatibilidad). */
  @Input() variante: ModalMensajeVariante = 'info';
  @Input() etiquetaBoton = 'Aceptar';
  /** Si viene vacío, solo se muestra el botón principal. */
  @Input() etiquetaBotonSecundario = '';

  @Output() cerrar = new EventEmitter<void>();
  @Output() accionSecundaria = new EventEmitter<void>();

  readonly idTitulo = `modal-mensaje-titulo-${Math.random().toString(36).slice(2, 9)}`;

  varianteEfectiva(): Exclude<ModalMensajeVariante, 'info'> {
    return this.variante === 'info' ? 'confirmacion' : this.variante;
  }

  claseTitulo(): string {
    const map: Record<Exclude<ModalMensajeVariante, 'info'>, string> = {
      confirmacion: 'confirmation-govco',
      exito: 'success-govco',
      error: 'error-govco',
      advertencia: 'warning-govco',
    };
    return map[this.varianteEfectiva()];
  }

  claseIcono(): string {
    const map: Record<Exclude<ModalMensajeVariante, 'info'>, string> = {
      confirmacion: 'modal-confirmation-icon',
      exito: 'modal-success-icon',
      error: 'modal-error-icon',
      advertencia: 'modal-warning-icon',
    };
    return map[this.varianteEfectiva()];
  }

  iconoBootstrap(): string {
    const map: Record<Exclude<ModalMensajeVariante, 'info'>, string> = {
      confirmacion: 'bi-question-circle-fill',
      exito: 'bi-check-circle-fill',
      error: 'bi-x-circle-fill',
      advertencia: 'bi-exclamation-triangle-fill',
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