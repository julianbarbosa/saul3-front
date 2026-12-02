import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

import { ValidacionCampo } from '../validacion-campo';

export { MENSAJE_CAMPO_REQUERIDO } from '../validacion-campo';

@Component({
  selector: 'app-input-text, app-input',
  imports: [],
  templateUrl: './input-text.html',
  styleUrls: ['../campo-formulario.css', './input-text.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InputText extends ValidacionCampo {
  readonly label = input.required<string>();
  override readonly id = input('input-text');
  readonly placeholder = input('');
  readonly autocomplete = input<string | null>(null);
  /** Oculta la etiqueta visual. El vínculo con el control se conserva. */
  readonly ocultarEtiqueta = input(false);
  /** Tipo nativo del input: fecha, hora y número usan el control del navegador, como en SAUL. */
  readonly type = input<'text' | 'email' | 'password' | 'date' | 'time' | 'number'>('text');
  /** En `type="password"`, muestra el control para ver u ocultar la contraseña. */
  readonly conVisibilidadContrasena = input(true);
  /** En `type="password"`, avisa cuando Bloq Mayús está activo (suele causar contraseñas mal escritas). */
  readonly avisoBloqMayus = input(true);
  /** Solo para `type="number"` (SAUL usa 0.01). */
  readonly step = input<string | null>(null);
  /** Atributo nativo `min` (p. ej. `type="date"` o `number`). */
  readonly min = input<string | null>(null);
  readonly valueChange = output<string>();
  readonly blurred = output<void>();
  /** Evento `change` nativo: en `type="time"` es cuando SAUL guarda (ng-change). */
  readonly changed = output<string>();

  readonly mostrarContrasena = signal(false);
  readonly bloqMayusActivo = signal(false);

  readonly idAvisoBloqMayus = computed(() => `${this.id()}-bloq-mayus`);

  /** Ids que describen el control (error y/o aviso de Bloq Mayús), o `null` si no hay. */
  readonly descripcion = computed<string | null>(() => {
    const ids = [
      this.enError() ? this.idError() : null,
      this.bloqMayusActivo() ? this.idAvisoBloqMayus() : null,
    ].filter((id): id is string => id !== null);
    return ids.length > 0 ? ids.join(' ') : null;
  });

  detectarBloqMayus(evento: KeyboardEvent | MouseEvent): void {
    if (this.avisoBloqMayus() && this.type() === 'password') {
      this.bloqMayusActivo.set(evento.getModifierState('CapsLock'));
    }
  }

  ocultarAvisoBloqMayus(): void {
    this.bloqMayusActivo.set(false);
  }

  readonly tipoInput = computed<string>(() => {
    const tipo = this.type();
    if (tipo !== 'password') {
      return tipo;
    }
    return this.mostrarContrasena() ? 'text' : 'password';
  });

  readonly conToggleContrasena = computed(
    () => this.type() === 'password' && this.conVisibilidadContrasena(),
  );

  alternarVisibilidadContrasena(): void {
    this.mostrarContrasena.update((visible) => !visible);
  }

  onInput(event: Event): void {
    this.registrarEntrada(event);
    if (!this.readOnly() && !this.disabled()) {
      this.valueChange.emit(this.valorActual());
    }
  }

  onBlur(event: Event): void {
    this.ocultarAvisoBloqMayus();
    this.marcarTocado();
    if (this.readOnly()) {
      return;
    }
    this.valueChange.emit((event.target as HTMLInputElement).value);
    this.blurred.emit();
  }

  onChange(event: Event): void {
    if (this.readOnly()) {
      return;
    }
    this.registrarEntrada(event);
    this.changed.emit((event.target as HTMLInputElement).value);
  }
}
