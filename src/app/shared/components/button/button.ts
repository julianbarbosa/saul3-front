import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-button',
  imports: [],
  templateUrl: './button.html',
  styleUrl: './button.css',
})
export class Button {
  @Input({ required: true }) label = '';
  @Input() type: 'button' | 'submit' | 'reset' = 'button';
  @Input() disabled = false;
  /** Guía de estilos: por defecto el botón va con borde y se rellena al pasar el mouse. */
  @Input() relleno = false;
  @Input() variante: 'primario' | 'exito' | 'advertencia' | 'peligro' = 'primario';
  /** «Middle button»: ocupa todo el ancho disponible. */
  @Input() bloque = false;
  @Input() icono: string | null = null;
  @Input() title: string | null = null;
  @Input() ariaLabel: string | null = null;
  @Input() soloIcono = false;
  @Input() compacto = false;

  @Output() clicked = new EventEmitter<void>();

  onClick(): void {
    if (!this.disabled) {
      this.clicked.emit();
    }
  }
}
