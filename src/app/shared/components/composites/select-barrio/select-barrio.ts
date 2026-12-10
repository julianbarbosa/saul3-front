import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';

import { CatastroService } from '../../../../core/services/catastro.service';
import { Select, SelectOption } from '../../select/select';

@Component({
  selector: 'app-select-barrio',
  imports: [Select],
  templateUrl: './select-barrio.html',
  styleUrl: './select-barrio.css',
  host: { '[attr.id]': 'null' },
})
export class SelectBarrio implements OnInit {
  private readonly catastro = inject(CatastroService);

  @Input() id = 'select-barrio';
  @Input() label = 'Barrio';
  @Input() placeholder = 'Seleccione un barrio';
  /** idbarrio seleccionado. */
  @Input() value = '';
  @Input() required = false;
  @Input() validar = false;
  @Input() mensajeError = 'Por favor seleccione un barrio.';

  @Output() valueChange = new EventEmitter<string>();

  readonly barrios = signal<SelectOption[]>([]);

  ngOnInit(): void {
    this.catastro.getBarrios().subscribe({
      next: (lista) => {
        const opciones = lista
          .map((barrio) => ({
            value: String(barrio.idbarrio),
            label: barrio.nombre,
          }))
          .sort((a, b) => a.label.localeCompare(b.label, 'es'));
        this.barrios.set(opciones);
      },
      error: () => this.barrios.set([]),
    });
  }

  elegir(valor: string): void {
    this.value = valor;
    this.valueChange.emit(valor);
  }
}
