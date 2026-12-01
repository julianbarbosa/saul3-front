import { Component, Input } from '@angular/core';

export type EtiquetaVariante = 'informativa' | 'completado' | 'error' | 'pendiente';

@Component({
  selector: 'app-etiqueta',
  imports: [],
  templateUrl: './etiqueta.html',
  styleUrl: './etiqueta.css',
})
export class Etiqueta {
  @Input({ required: true }) texto = '';
  /** `informativa` = fondo gris; el resto son estados Gov.co. */
  @Input() variante: EtiquetaVariante = 'informativa';
}