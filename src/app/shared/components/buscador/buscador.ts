import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  inject,
  signal,
  viewChild,
} from '@angular/core';

export interface BuscadorSugerencia {
  id?: string;
  /** Fragmento resaltado en negrita (como en el mockup Gov.co). */
  destacado: string;
  /** Texto completo opcional; si no viene, se arma con `textoSugerencia`. */
  etiqueta?: string;
}

@Component({
  selector: 'app-buscador',
  imports: [],
  templateUrl: './buscador.html',
  styleUrl: './buscador.css',
})
export class Buscador {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  @Input() id = 'buscador';
  @Input() placeholder = 'Buscar por componente';
  @Input() ariaLabel = 'Buscador';
  @Input() disabled = false;
  /** Si es true, no aplica el panel activo automático del KIT Gov.co. */
  @Input() noActive = false;
  /** Gov.co vacía el campo al elegir una sugerencia; en listados conviene dejarlo en false. */
  @Input() limpiarAlSeleccionar = true;
  /** Plantilla del texto de cada ítem: {{destacado}} se sustituye. */
  @Input() textoSugerencia = 'Sugerencia de búsqueda con la palabra';
  @Input() sugerencias: BuscadorSugerencia[] = [];

  @Input()
  set value(valor: string) {
    this.valorActual = valor ?? '';
    this.sincronizarEstadoBarra();
  }
  get value(): string {
    return this.valorActual;
  }

  @Output() valueChange = new EventEmitter<string>();
  @Output() buscar = new EventEmitter<string>();
  @Output() limpiar = new EventEmitter<void>();
  @Output() sugerenciaSeleccionada = new EventEmitter<BuscadorSugerencia>();

  private valorActual = '';
  readonly activo = signal(false);
  readonly conContenido = signal(false);

  private readonly inputRef = viewChild<ElementRef<HTMLInputElement>>('inputBusqueda');

  get mostrarSugerencias(): boolean {
    return !this.noActive && this.activo() && this.sugerencias.length > 0;
  }

  onInput(evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.valorActual = valor;
    this.sincronizarEstadoBarra();
    this.valueChange.emit(valor);
  }

  onFocus(): void {
    this.sincronizarEstadoBarra();
  }

  onBlurInput(): void {
    this.evaluarFocoFuera();
  }

  onBlurLimpiar(): void {
    this.evaluarFocoFuera();
  }

  onBlurSugerencia(): void {
    this.evaluarFocoFuera();
  }

  onKeydownInput(evento: KeyboardEvent): void {
    if (!this.mostrarSugerencias) {
      if (evento.key === 'Enter') {
        evento.preventDefault();
        this.dispararBusqueda();
      }
      return;
    }

    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      this.enfocarSugerencia(0);
      return;
    }
    if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      return;
    }
    if (evento.key === 'Enter') {
      evento.preventDefault();
      this.dispararBusqueda();
    }
  }

  onKeydownSugerencia(evento: KeyboardEvent, indice: number): void {
    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      this.enfocarSugerencia(indice + 1);
      return;
    }
    if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      if (indice === 0) {
        this.inputRef()?.nativeElement.focus();
        return;
      }
      this.enfocarSugerencia(indice - 1);
    }
  }

  limpiarBusqueda(): void {
    this.valorActual = '';
    this.sincronizarEstadoBarra();
    this.valueChange.emit('');
    this.limpiar.emit();
    queueMicrotask(() => this.inputRef()?.nativeElement.focus());
  }

  clicIconoBuscar(): void {
    this.dispararBusqueda();
  }

  seleccionarSugerencia(sugerencia: BuscadorSugerencia, evento: Event): void {
    evento.preventDefault();
    this.sugerenciaSeleccionada.emit(sugerencia);
    if (this.limpiarAlSeleccionar) {
      this.valorActual = '';
      this.activo.set(false);
      this.conContenido.set(false);
      this.valueChange.emit('');
      return;
    }
    this.valorActual = sugerencia.destacado;
    this.sincronizarEstadoBarra();
    this.activo.set(false);
    this.valueChange.emit(this.valorActual);
  }

  trackSugerencia(sugerencia: BuscadorSugerencia, indice: number): string {
    return sugerencia.id ?? `${sugerencia.destacado}-${indice}`;
  }

  private sincronizarEstadoBarra(): void {
    if (this.noActive || this.disabled) {
      this.activo.set(false);
      this.conContenido.set(this.valorActual.trim().length > 0);
      return;
    }
    const vacio = this.valorActual.trim().length === 0;
    this.conContenido.set(!vacio);
    this.activo.set(!vacio);
  }

  private dispararBusqueda(): void {
    this.buscar.emit(this.valorActual.trim());
  }

  private evaluarFocoFuera(): void {
    setTimeout(() => {
      if (!this.host.nativeElement.contains(document.activeElement)) {
        this.activo.set(false);
      }
    }, 100);
  }

  private enfocarSugerencia(indice: number): void {
    const enlaces = this.host.nativeElement.querySelectorAll<HTMLButtonElement>(
      '.options-search-govco li button',
    );
    if (!enlaces.length) {
      return;
    }
    const destino = enlaces[Math.min(indice, enlaces.length - 1)];
    destino?.focus();
  }
}