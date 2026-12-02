import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-button',
  imports: [],
  templateUrl: './button.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Button {
  readonly label = input.required<string>();
  readonly type = input<'button' | 'submit' | 'reset'>('button');
  readonly disabled = input(false);
  /** Guía de estilos: por defecto el botón va con borde y se rellena al pasar el mouse. */
  readonly relleno = input(false);
  readonly variante = input<'primario' | 'exito' | 'peligro'>('primario');
  /** «Middle button»: ocupa todo el ancho disponible. */
  readonly bloque = input(false);

  readonly clicked = output<void>();

  onClick(): void {
    if (!this.disabled()) {
      this.clicked.emit();
    }
  }
}
