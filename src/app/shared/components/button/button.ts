import { Component, EventEmitter, Input, Output } from '@angular/core';

/** Colores del botón según la guía KIT SAUL3. */
export type VarianteBoton = 'primario' | 'exito' | 'advertencia' | 'peligro';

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
  @Input() variante: VarianteBoton = 'primario';
  /** «Middle button»: ocupa todo el ancho disponible. */
  @Input() bloque = false;
  @Input() icono: string | null = null;
  @Input() title: string | null = null;
  @Input() ariaLabel: string | null = null;
  @Input() soloIcono = false;
  @Input() compacto = false;
  /** Texto con los mismos estados del botón: reposo, hover, foco y deshabilitado. */
  @Input() enlace = false;

  @Output() clicked = new EventEmitter<void>();

  onClick(): void {
    if (!this.disabled) {
      this.clicked.emit();
    }
  }
}
