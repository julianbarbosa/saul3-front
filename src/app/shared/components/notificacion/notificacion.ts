import { Component, EventEmitter, Input, Output } from '@angular/core';

export type NotificacionTipo = 'info' | 'exito' | 'error';

/**
 * Notificación tipo tostada.
 * `info` es informativa, `exito` positiva y `error` negativa.
 * Con `fija` se ancla arriba a la derecha; si no, queda en el flujo de la pantalla.
 */
@Component({
  selector: 'app-notificacion',
  imports: [],
  templateUrl: './notificacion.html',
  styleUrl: './notificacion.css',
  host: {
    '[class.notificacion-host--fija]': 'fija',
  },
})
export class Notificacion {
  @Input() titulo = 'Título notificación';
  @Input() mensaje = '';
  @Input() tipo: NotificacionTipo = 'info';
  /** Texto corto a la derecha del título, por ejemplo «Hace unos segundos». */
  @Input() tiempo = '';
  @Input() visible = true;
  /** La deja fija en la esquina superior derecha. */
  @Input() fija = false;
  /** Muestra la X. Si el aviso contiene el formulario, se deja en false. */
  @Input() cerrable = true;

  @Output() cerrar = new EventEmitter<void>();

  icono(): string {
    const iconos: Record<NotificacionTipo, string> = {
      info: 'bi-info-circle',
      exito: 'bi-check-circle',
      error: 'bi-x-circle',
    };
    return iconos[this.tipo];
  }
}
