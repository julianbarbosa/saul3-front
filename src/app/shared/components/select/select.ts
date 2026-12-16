import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  inject,
  signal,
} from '@angular/core';

import { ValidacionCampo } from '../validacion-campo';

export type SelectOption = string | { value: string; label: string; icono?: string };

@Component({
  selector: 'app-select',
  imports: [],
  templateUrl: './select.html',
  styleUrls: ['../campo-formulario.css', './select.css'],
})
export class Select extends ValidacionCampo {
  private readonly elemento = inject(ElementRef<HTMLElement>);

  @Input({ required: true }) label = '';
  @Input() override id = 'select';
  @Input() options: SelectOption[] = [];
  @Input() placeholder = 'Seleccione...';
  @Output() valueChange = new EventEmitter<string>();

  readonly abierto = signal(false);
  readonly indiceResaltado = signal(-1);

  get idLista(): string {
    return `${this.id}-lista`;
  }

  optionValue(option: SelectOption): string {
    return typeof option === 'string' ? option : option.value;
  }

  optionLabel(option: SelectOption): string {
    return typeof option === 'string' ? option : option.label;
  }

  optionIcono(option: SelectOption): string | null {
    if (typeof option === 'string' || !option.icono) {
      return null;
    }
    const icono = option.icono.trim();
    return icono !== '' ? icono : null;
  }

  iconoSeleccionado(): string | null {
    if (this.vacio) {
      return null;
    }
    const encontrada = this.options.find((opcion) => this.optionValue(opcion) === this.valorActual);
    return encontrada ? this.optionIcono(encontrada) : null;
  }

  trackOption(option: SelectOption): string {
    return this.optionValue(option);
  }

  textoVisible(): string {
    if (this.vacio) {
      return this.placeholder;
    }
    const encontrada = this.options.find((opcion) => this.optionValue(opcion) === this.valorActual);
    return encontrada ? this.optionLabel(encontrada) : this.valorActual;
  }

  esOpcionSeleccionada(option: SelectOption): boolean {
    return this.optionValue(option) === this.valorActual && !this.vacio;
  }

  alternarLista(): void {
    if (this.readOnly || this.disabled) {
      return;
    }
    if (this.abierto()) {
      this.cerrarLista();
      return;
    }
    this.abrirLista();
  }

  abrirLista(): void {
    this.abierto.set(true);
    const indice = this.options.findIndex((opcion) => this.optionValue(opcion) === this.valorActual);
    this.indiceResaltado.set(indice >= 0 ? indice : 0);
  }

  cerrarLista(): void {
    this.abierto.set(false);
    this.indiceResaltado.set(-1);
  }

  seleccionarOpcion(option: SelectOption, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (this.readOnly || this.disabled) {
      return;
    }
    this.valorActual = this.optionValue(option);
    this.marcarTocado();
    this.valueChange.emit(this.valorActual);
    this.cerrarLista();
  }

  resaltarOpcion(indice: number): void {
    const opcion = this.options[indice];
    if (opcion && this.esOpcionSeleccionada(opcion)) {
      this.indiceResaltado.set(-1);
      return;
    }
    this.indiceResaltado.set(indice);
  }

  onDisparadorKeydown(evento: KeyboardEvent): void {
    if (this.readOnly || this.disabled) {
      return;
    }
    switch (evento.key) {
      case 'ArrowDown':
        evento.preventDefault();
        if (!this.abierto()) {
          this.abrirLista();
          return;
        }
        this.indiceResaltado.update((i) => Math.min(i + 1, this.options.length - 1));
        break;
      case 'ArrowUp':
        evento.preventDefault();
        if (!this.abierto()) {
          this.abrirLista();
          return;
        }
        this.indiceResaltado.update((i) => Math.max(i - 1, 0));
        break;
      case 'Enter':
      case ' ':
        evento.preventDefault();
        if (!this.abierto()) {
          this.abrirLista();
          return;
        }
        if (this.indiceResaltado() >= 0 && this.options[this.indiceResaltado()]) {
          this.seleccionarOpcion(this.options[this.indiceResaltado()]);
        }
        break;
      case 'Escape':
        if (this.abierto()) {
          evento.preventDefault();
          this.cerrarLista();
        }
        break;
      default:
        break;
    }
  }

  onDisparadorBlur(): void {
    queueMicrotask(() => {
      if (!this.elemento.nativeElement.contains(document.activeElement)) {
        this.cerrarLista();
        this.marcarTocado();
      }
    });
  }

  @HostListener('document:click', ['$event'])
  cerrarSiClickFuera(evento: MouseEvent): void {
    if (!this.abierto()) {
      return;
    }
    const destino = evento.target as Node | null;
    if (destino && !this.elemento.nativeElement.contains(destino)) {
      this.cerrarLista();
      this.marcarTocado();
    }
  }

  onChange(event: Event): void {
    if (this.readOnly) {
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