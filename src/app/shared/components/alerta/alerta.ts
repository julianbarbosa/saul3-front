import { Component, EventEmitter, Input, Output } from '@angular/core';

export type AlertaTipo = 'info' | 'exito' | 'error';

/**
 * Alerta de notificación Gov.co v5 (`container-alerta-govco`, componente «Alerta Notificación»):
 * barra con icono, mensaje y botón para cerrar, dentro de la pantalla.
 *
 * - `info`: azul cobalto sobre gris; `exito`: verde; `error`: rojo.
 * - `error` se anuncia de inmediato a los lectores de pantalla (`role="alert"`); las demás
 *   esperan a que el lector termine (`role="status"`).
 * - No se cierra sola: la pantalla decide cuándo quitarla (al escuchar `cerrar`).
 * - Los iconos son los equivalentes de bootstrap-icons, que ya carga el proyecto.
 */
@Component({
  selector: 'app-alerta',
  imports: [],
  templateUrl: './alerta.html',
  styleUrl: './alerta.css',
})
export class Alerta {
  @Input({ required: true }) mensaje = '';
  @Input() tipo: AlertaTipo = 'info';
  /** Muestra la X para cerrar. */
  @Input() cerrable = true;

  @Output() cerrar = new EventEmitter<void>();

  icono(): string {
    const iconos: Record<AlertaTipo, string> = {
      info: 'bi-info-circle',
      exito: 'bi-check-circle',
      error: 'bi-x-circle',
    };
    return iconos[this.tipo];
  }
}
