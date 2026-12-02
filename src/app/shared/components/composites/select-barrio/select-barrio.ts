import {
  ChangeDetectionStrategy,
  Component,
  inject,
  Input,
  input,
  model,
  OnInit,
  signal,
  DestroyRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
  private readonly destroyRef = inject(DestroyRef);

  readonly label = input('Barrio');
  readonly placeholder = input('Seleccione un barrio');
  /** idbarrio seleccionado (string). */
  readonly value = model('');

  barrios = signal<SelectOption[]>([]);

  ngOnInit(): void {
    this.catastro
      .getBarrios()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((lista) => {
        this.barrios.set(
          lista.map((b) => ({
            value: String(b.idbarrio),
            label: b.nombre,
          })),
        );
      });
  }
}
