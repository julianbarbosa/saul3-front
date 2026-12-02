import { ChangeDetectionStrategy, Component, inject, input, model, signal } from '@angular/core';
import { CatastroService } from '../../../../core/services/catastro.service';
import { Select, SelectOption } from '../../select/select';

@Component({
  selector: 'app-select-comuna',
  imports: [Select],
  templateUrl: './select-comuna.html',
  styleUrl: './select-comuna.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectComuna {
  private readonly catastro = inject(CatastroService);

  readonly label = input('Comuna');
  readonly placeholder = input('Seleccione una comuna');
  readonly value = model('');

  comunas = signal<SelectOption[]>([]);

  ngOnInit(): void {
    this.catastro.getComunas().subscribe((lista) => {
      this.comunas.set(
        lista.map((c: any) => ({
          value: String(c.idcomuna),
          label: c.codigo,
        })),
      );
    });
  }
}
