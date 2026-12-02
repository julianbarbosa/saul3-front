import { ChangeDetectionStrategy, Component, inject, Input, input, model, OnInit, signal } from '@angular/core';
import { CatastroService } from '../../../../core/services/catastro.service';
import { Select, SelectOption } from '../../select/select';

@Component({
  selector: 'app-select-barrio',
  imports: [Select],
  templateUrl: './select-barrio.html',
  styleUrl: './select-barrio.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectBarrio implements OnInit {
  private readonly catastro = inject(CatastroService);

  readonly label = input('Barrio');
  readonly placeholder = input('Seleccione un barrio');
  /** idbarrio seleccionado (string). */
  readonly value = model('');

  barrios = signal<SelectOption[]>([]);

  ngOnInit(): void {
    this.catastro.getBarrios().subscribe((lista) => {
      this.barrios.set(
        lista.map((b) => ({
          value: String(b.idbarrio),
          label: b.nombre,
        })),
      );
    });
  }
}
