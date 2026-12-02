import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { ValidacionCampo } from '../validacion-campo';

export type SelectOption = string | { value: string; label: string };

@Component({
  selector: 'app-select',
  imports: [],
  templateUrl: './select.html',
  styleUrls: ['../campo-formulario.css', './select.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Select extends ValidacionCampo {
  readonly label = input.required<string>();
  override readonly id = input('select');
  readonly options = input<SelectOption[]>([]);
  readonly placeholder = input('Seleccione...');
  readonly valueChange = output<string>();

  optionValue(option: SelectOption): string {
    return typeof option === 'string' ? option : option.value;
  }

  optionLabel(option: SelectOption): string {
    return typeof option === 'string' ? option : option.label;
  }

  trackOption(option: SelectOption): string {
    return this.optionValue(option);
  }

  onChange(event: Event): void {
    if (this.readOnly()) {
      return;
    }
    this.registrarEntrada(event);
    this.marcarTocado();
    this.valueChange.emit((event.target as HTMLSelectElement).value);
  }

  onBlur(): void {
    this.marcarTocado();
  }
}
