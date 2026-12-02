import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Popup reutilizable para mensajes de operación (éxito, error o informativo). */
@Component({
  selector: 'app-modal-mensaje',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './modal-mensaje.html',
  styleUrl: './modal-mensaje.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModalMensajeComponent {
  readonly visible = input(false);
  readonly titulo = input('Mensaje');
  readonly mensaje = input('');
  readonly variante = input<'info' | 'exito' | 'error'>('info');

  readonly cerrar = output<void>();

  claseEncabezado(): string {
    switch (this.variante()) {
      case 'exito':
        return 'text-bg-success';
      case 'error':
        return 'text-bg-danger';
      default:
        return 'text-bg-primary';
    }
  }

  solicitarCierre(): void {
    this.cerrar.emit();
  }
}
