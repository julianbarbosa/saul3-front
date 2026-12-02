import { computed, Directive, input, linkedSignal, signal } from '@angular/core';

export const MENSAJE_CAMPO_REQUERIDO = 'Campo requerido*';

/**
 * Estado de validación común a app-input, app-select y app-textarea (KIT UI SAUL3):
 * Error = obligatorio vacío; Success = obligatorio diligenciado.
 * Solo se muestra después de que el usuario sale del campo o cuando el contenedor
 * lo fuerza con `validar` (p. ej. al pulsar «Continuar»). Los campos de solo lectura no se validan.
 */
@Directive()
export abstract class ValidacionCampo {
  readonly id = input('campo');
  readonly readOnly = input(false);
  readonly disabled = input(false);
  /** Marca error visual (p. ej. correo inválido) además de obligatorio vacío. */
  readonly invalidoExterno = input(false);
  readonly required = input(false);
  /** Fuerza a mostrar el estado de validación aunque el usuario no haya tocado el campo. */
  readonly validar = input(false);
  readonly mensajeError = input(MENSAJE_CAMPO_REQUERIDO);

  /**
   * Valor que entrega el padre. Cada subclase avisa los cambios con su propio `valueChange`
   * (no es un `model()`: cada campo emite en un momento distinto —al escribir, al salir o al elegir—
   * y los padres dependen de ese momento).
   */
  readonly value = input<string | null | undefined>('');

  /** Lo que se muestra: parte del valor del padre y sigue lo que el usuario escribe hasta que el padre lo reemplace. */
  protected readonly valorActual = linkedSignal(() => this.value() ?? '');
  protected readonly tocado = signal(false);

  readonly vacio = computed(() => this.valorActual().trim().length === 0);

  private readonly mostrarValidacion = computed(
    () => this.required() && !this.readOnly() && !this.disabled() && (this.tocado() || this.validar()),
  );

  readonly enError = computed(
    () => this.invalidoExterno() || (this.mostrarValidacion() && this.vacio()),
  );

  readonly enExito = computed(
    () => !this.invalidoExterno() && this.mostrarValidacion() && !this.vacio(),
  );

  readonly idError = computed(() => `${this.id()}-error`);

  /** Lo que el usuario escribe, para que el estado cambie mientras escribe. */
  protected registrarEntrada(event: Event): void {
    if (this.readOnly()) {
      return;
    }
    this.valorActual.set(
      (event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value,
    );
  }

  protected marcarTocado(): void {
    this.tocado.set(true);
  }
}
