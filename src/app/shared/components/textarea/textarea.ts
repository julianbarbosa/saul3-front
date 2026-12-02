import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';

import { ValidacionCampo } from '../validacion-campo';

/** Alto máximo del cuadro; a partir de ahí hace scroll. Debe coincidir con `max-height` del CSS. */
const ALTO_MAXIMO = 320;

@Component({
  selector: 'app-textarea',
  imports: [],
  templateUrl: './textarea.html',
  styleUrls: ['../campo-formulario.css', './textarea.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Textarea extends ValidacionCampo implements AfterViewInit {
  readonly label = input.required<string>();
  override readonly id = input('textarea');
  readonly placeholder = input('');
  /** Oculta la etiqueta visual. El vínculo con el control se conserva. */
  readonly ocultarEtiqueta = input(false);
  readonly valueChange = output<string>();
  readonly blurred = output<void>();

  private readonly cuadro = viewChild<ElementRef<HTMLTextAreaElement>>('cuadro');

  /**
   * Reemplaza al antiguo `ngOnChanges`: cuando el padre cambia `value`, se escribe en el
   * elemento nativo (lo escrito por el usuario puede diferir del valor enlazado) y se reajusta el alto.
   */
  private readonly sincronizarValor = effect(() => {
    const valor = this.value() ?? '';
    const elemento = this.cuadro()?.nativeElement;
    if (!elemento) {
      return;
    }
    untracked(() => {
      elemento.value = valor;
      this.ajustarAlto();
    });
  });

  ngAfterViewInit(): void {
    this.ajustarAlto();
  }

  ajustarAlto(): void {
    const elemento = this.cuadro()?.nativeElement;
    if (!elemento) {
      return;
    }
    elemento.style.height = 'auto';
    const alto = elemento.scrollHeight;
    elemento.style.height = `${Math.min(alto, ALTO_MAXIMO)}px`;
    elemento.style.overflowY = alto > ALTO_MAXIMO ? 'auto' : 'hidden';
  }

  onInput(event: Event): void {
    this.registrarEntrada(event);
    this.ajustarAlto();
  }

  onBlur(event: Event): void {
    this.marcarTocado();
    if (this.readOnly()) {
      return;
    }
    this.valueChange.emit((event.target as HTMLTextAreaElement).value);
    this.blurred.emit();
  }
}
