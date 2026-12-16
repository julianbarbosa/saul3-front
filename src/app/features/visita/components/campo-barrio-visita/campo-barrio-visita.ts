import { Component, computed, input, output } from '@angular/core';

import { Barrio } from '../../../../core/services/catastro.service';
import { Select } from '../../../../shared/components/select/select';
import { opcionesBarrio, SeleccionBarrio, seleccionDeBarrio } from '../../utils/barrio-visita';

/**
 * Lista de barrios de catastro para el campo «Barrio o Urbanización» de la visita.
 *
 * Guarda el nombre del barrio (no el idbarrio, como `app-select-barrio` de shared) porque así
 * lo guarda SAUL en `itemvisita`. Al elegir emite también el código y la comuna para que la
 * gestión llene esos campos. La lista llega como input: la gestión la consulta una sola vez,
 * aunque el campo se vuelva a pintar al cambiar de categoría.
 */
@Component({
  selector: 'app-campo-barrio-visita',
  imports: [Select],
  templateUrl: './campo-barrio-visita.html',
})
export class CampoBarrioVisita {
  readonly id = input.required<string>();
  readonly label = input.required<string>();
  readonly barrios = input<readonly Barrio[]>([]);
  /** Nombre del barrio guardado en la visita. */
  readonly value = input('');
  readonly readOnly = input(false);
  readonly required = input(false);
  readonly validar = input(false);

  readonly seleccion = output<SeleccionBarrio>();

  readonly opciones = computed(() => opcionesBarrio(this.barrios(), this.value()));

  elegir(nombre: string): void {
    if (this.readOnly()) {
      return;
    }
    this.seleccion.emit(seleccionDeBarrio(this.barrios(), nombre));
  }
}
