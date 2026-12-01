import { Component, EventEmitter, Input, Output, signal } from '@angular/core';

import { ValidacionCampo } from '../validacion-campo';

export { MENSAJE_CAMPO_REQUERIDO } from '../validacion-campo';

@Component({
  selector: 'app-input-text, app-input',
  imports: [],
  templateUrl: './input-text.html',
  styleUrls: ['../campo-formulario.css', './input-text.css'],
})
export class InputText extends ValidacionCampo {
  @Input({ required: true }) label = '';
  @Input() override id = 'input-text';
  @Input() placeholder = '';
  @Input() autocomplete: string | null = null;
  /** Oculta la etiqueta visual. El vínculo con el control se conserva. */
  @Input() ocultarEtiqueta = false;
  /** Tipo nativo del input: fecha, hora y número usan el control del navegador, como en SAUL. */
  @Input() type: 'text' | 'email' | 'password' | 'date' | 'time' | 'number' = 'text';
  /** En `type="password"`, muestra el control para ver u ocultar la contraseña. */
  @Input() conVisibilidadContrasena = true;
  /** En `type="password"`, avisa cuando Bloq Mayús está activo (suele causar contraseñas mal escritas). */
  @Input() avisoBloqMayus = true;
  /** Solo para `type="number"` (SAUL usa 0.01). */
  @Input() step: string | null = null;
  /** Atributo nativo `min` (p. ej. `type="date"` o `number`). */
  @Input() min: string | null = null;
  @Output() valueChange = new EventEmitter<string>();
  @Output() blurred = new EventEmitter<void>();
  /** Evento `change` nativo: en `type="time"` es cuando SAUL guarda (ng-change). */
  @Output() changed = new EventEmitter<string>();

  readonly mostrarContrasena = signal(false);
  readonly bloqMayusActivo = signal(false);

  get idAvisoBloqMayus(): string {
    return `${this.id}-bloq-mayus`;
  }

  /** Ids que describen el control (error y/o aviso de Bloq Mayús), o `null` si no hay. */
  get descripcion(): string | null {
    const ids = [
      this.enError ? this.idError : null,
      this.bloqMayusActivo() ? this.idAvisoBloqMayus : null,
    ].filter((id): id is string => id !== null);
    return ids.length > 0 ? ids.join(' ') : null;
  }

  detectarBloqMayus(evento: KeyboardEvent | MouseEvent): void {
    if (this.avisoBloqMayus && this.type === 'password') {
      this.bloqMayusActivo.set(evento.getModifierState('CapsLock'));
    }
  }

  ocultarAvisoBloqMayus(): void {
    this.bloqMayusActivo.set(false);
  }

  get tipoInput(): string {
    if (this.type !== 'password') {
      return this.type;
    }
    return this.mostrarContrasena() ? 'text' : 'password';
  }

  get conToggleContrasena(): boolean {
    return this.type === 'password' && this.conVisibilidadContrasena;
  }

  alternarVisibilidadContrasena(): void {
    this.mostrarContrasena.update((visible) => !visible);
  }

  onInput(event: Event): void {
    this.registrarEntrada(event);
    if (!this.readOnly && !this.disabled) {
      this.valueChange.emit(this.valorActual);
    }
  }

  onBlur(event: Event): void {
    this.ocultarAvisoBloqMayus();
    this.marcarTocado();
    if (this.readOnly) {
      return;
    }
    this.valueChange.emit((event.target as HTMLInputElement).value);
    this.blurred.emit();
  }

  onChange(event: Event): void {
    if (this.readOnly) {
      return;
    }
    this.registrarEntrada(event);
    this.changed.emit((event.target as HTMLInputElement).value);
  }
}
