import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  model,
  signal,
  DestroyRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
  private readonly destroyRef = inject(DestroyRef);

  readonly label = input('Comuna');
  readonly placeholder = input('Seleccione una comuna');
  readonly value = model('');

  comunas = signal<SelectOption[]>([]);

  ngOnInit(): void {
    this.catastro
      .getComunas()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((lista) => {
        this.comunas.set(
          lista.map((c: any) => ({
            value: String(c.idcomuna),
            label: c.codigo,
          })),
        );
      });
  }
}
