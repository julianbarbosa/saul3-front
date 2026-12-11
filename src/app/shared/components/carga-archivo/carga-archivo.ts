import { Component, ElementRef, EventEmitter, Input, Output, signal, viewChild } from '@angular/core';

/** Archivo que ya está en el servidor y se muestra en la misma lista del componente. */
export interface ArchivoVisible {
  id: string | number;
  nombre: string;
  tamano?: number | null;
}

const MENSAJES = {
  extension: 'Formato de archivo no permitido.',
  extensiones: 'Uno de los archivos tiene un formato no admitido.',
  tamano: 'El archivo excede el tamaño máximo permitido.',
  tamanos: 'Uno de los archivos excede el tamaño máximo permitido.',
  sinArchivo: 'Seleccione un documento para adjuntar.',
  cantidad: 'Supera la cantidad de archivos permitida.',
};

/**
 * Carga de archivos (guía GOV.CO) con la fuente, el tamaño de input y los colores del proyecto.
 * Valida extensión, peso y cantidad. «Cargar archivo» adjunta; la papelera quita.
 * `alCargar` y `alEliminar` procesan en el servidor; si no vienen, el cambio queda en el componente.
 */
@Component({
  selector: 'app-carga-archivo',
  imports: [],
  templateUrl: './carga-archivo.html',
  styleUrl: './carga-archivo.css',
  host: {
    '[attr.id]': 'null',
  },
})
export class CargaArchivo {
  @Input() id = 'carga-archivo';
  @Input() label = 'Archivo';
  @Input() required = false;
  @Input() multiple = false;
  @Input() disabled = false;
  /** Sin punto y en cualquier mayúscula. Vacío: cualquier tipo. */
  @Input() extensiones: string[] = [];
  /** Bytes. 0 no limita. Por defecto 2 MB. */
  @Input() pesoMaximo = 2 * 1024 * 1024;
  /** Tope de archivos adjuntos. Por defecto 5. */
  @Input() cantidadMaxima = 5;
  @Input() alCargar: ((archivos: File[]) => Promise<File[]>) | null = null;
  @Input() alEliminar: ((archivo: File) => Promise<boolean>) | null = null;
  /** Oculta el selector. Solo quedan los archivos ya cargados. */
  @Input() soloLectura = false;
  /** Adjuntos del servidor. Se pintan una sola vez, en esta lista. */
  @Input() existentes: ArchivoVisible[] = [];
  @Input() alAbrir: ((id: string | number) => void) | null = null;
  @Input() alQuitarExistente: ((id: string | number) => Promise<void> | void) | null = null;
  /**
   * `true` (por defecto): el error se muestra en texto rojo debajo del campo.
   * `false`: no se pinta aquí; quien usa el componente lo muestra (p. ej. en app-modal-mensaje)
   * escuchando `errorArchivo`.
   */
  @Input() errorEnLinea = true;

  @Output() archivosChange = new EventEmitter<File[]>();
  /** Mensaje de cada error de validación o de carga (peso, formato, cantidad, falla al subir). */
  @Output() errorArchivo = new EventEmitter<string>();

  private readonly selector = viewChild<ElementRef<HTMLInputElement>>('selector');

  readonly adjuntos = signal<File[]>([]);
  readonly seleccionados = signal<File[]>([]);
  readonly mensaje = signal('');
  readonly error = signal(false);
  readonly cargando = signal(false);

  get textoFormatos(): string {
    if (this.extensiones.length === 0) {
      return 'Cualquier tipo de archivo.';
    }
    return `Formatos: ${this.extensiones.join(', ')}.`;
  }

  get textoPeso(): string {
    if (this.pesoMaximo <= 0) {
      return 'Sin límite de peso';
    }
    return `Peso máximo: ${textoTamano(this.pesoMaximo)}`;
  }

  get accept(): string | null {
    if (this.extensiones.length === 0) {
      return null;
    }
    return this.extensiones.map((extension) => `.${extension.replace(/^\./, '')}`).join(',');
  }

  nombreSeleccion(): string {
    const archivos = this.seleccionados();
    if (archivos.length > 1) {
      return `${archivos.length} archivos seleccionados`;
    }
    return archivos[0]?.name || 'Sin archivo seleccionado';
  }

  puedeElegir(): boolean {
    return !this.disabled && this.adjuntos().length < this.cantidadMaxima;
  }

  botonDeshabilitado(): boolean {
    return this.disabled || this.cargando() || this.seleccionados().length === 0;
  }

  /** No repite un archivo que ya viene en `existentes`. */
  adjuntosLocales(): File[] {
    const nombres = new Set(this.existentes.map((archivo) => archivo.nombre));
    return this.adjuntos().filter((archivo) => !nombres.has(archivo.name));
  }

  muestraDetalle(): boolean {
    return (
      this.errorVisibleEnLinea() || this.adjuntosLocales().length > 0 || this.existentes.length > 0
    );
  }

  errorVisibleEnLinea(): boolean {
    return this.error() && this.errorEnLinea;
  }

  textoTamano = textoTamano;

  alElegir(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const archivos = Array.from(input.files ?? []);
    this.seleccionados.set([]);
    this.error.set(false);
    this.mensaje.set('');

    if (this.adjuntos().length + archivos.length > this.cantidadMaxima) {
      this.mostrarError(MENSAJES.cantidad);
      input.value = '';
      return;
    }
    if (archivos.length === 0) {
      this.mostrarError(MENSAJES.sinArchivo);
      return;
    }

    const validacion = this.validar(archivos);
    if (validacion.extension > 0 || validacion.tamano > 0) {
      this.mostrarError(textoError(validacion.extension, validacion.tamano));
      input.value = '';
      return;
    }
    this.seleccionados.set(archivos);
  }

  async cargar(): Promise<void> {
    const elegidos = this.seleccionados();
    if (elegidos.length === 0 || this.cargando()) {
      this.mostrarError(MENSAJES.sinArchivo);
      return;
    }
    this.cargando.set(true);
    this.error.set(false);
    this.mensaje.set('');
    try {
      const aceptados = this.alCargar ? await this.alCargar(elegidos) : elegidos;
      if (aceptados.length > 0) {
        this.adjuntos.update((actuales) => [...actuales, ...aceptados]);
        this.archivosChange.emit(this.adjuntos());
      }
      this.seleccionados.set([]);
      this.limpiarSelector();
    } catch (error) {
      this.mostrarError(textoDeError(error));
    } finally {
      this.cargando.set(false);
    }
  }

  async quitar(archivo: File): Promise<void> {
    if (this.cargando()) {
      return;
    }
    this.cargando.set(true);
    try {
      const permitido = this.alEliminar ? await this.alEliminar(archivo) : true;
      if (permitido === false) {
        return;
      }
      this.adjuntos.update((actuales) => actuales.filter((item) => item !== archivo));
      this.archivosChange.emit(this.adjuntos());
      if (this.adjuntos().length === 0) {
        this.error.set(false);
        this.mensaje.set('');
      }
    } catch (error) {
      this.mostrarError(textoDeError(error));
    } finally {
      this.cargando.set(false);
    }
  }

  private validar(archivos: File[]): { extension: number; tamano: number } {
    const permitidas = this.extensiones.map((extension) => extension.replace(/^\./, '').toLowerCase());
    let extension = 0;
    let tamano = 0;
    for (const archivo of archivos) {
      const sufijo = archivo.name.split('.').pop()?.toLowerCase() ?? '';
      if (permitidas.length > 0 && !permitidas.includes(sufijo)) {
        extension += 1;
        continue;
      }
      if (this.pesoMaximo > 0 && archivo.size > this.pesoMaximo) {
        tamano += 1;
      }
    }
    return { extension, tamano };
  }

  abrirExistente(archivo: ArchivoVisible): void {
    this.alAbrir?.(archivo.id);
  }

  async quitarExistente(archivo: ArchivoVisible): Promise<void> {
    if (this.soloLectura || !this.alQuitarExistente) {
      return;
    }
    await this.alQuitarExistente(archivo.id);
  }

  private limpiarSelector(): void {
    const input = this.selector()?.nativeElement;
    if (input) {
      input.value = '';
    }
  }

  private mostrarError(texto: string): void {
    this.seleccionados.set([]);
    this.error.set(true);
    this.mensaje.set(texto);
    this.errorArchivo.emit(texto);
  }
}

export function textoTamano(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} bytes`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.trunc(bytes / 1024)} KB`;
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${Math.trunc(bytes / (1024 * 1024))} MB`;
  }
  return `${Math.trunc(bytes / (1024 * 1024 * 1024))} GB`;
}

function textoError(extensiones: number, tamanos: number): string {
  const partes: string[] = [];
  if (extensiones === 1) {
    partes.push(MENSAJES.extension);
  } else if (extensiones > 1) {
    partes.push(MENSAJES.extensiones);
  }
  if (tamanos === 1) {
    partes.push(MENSAJES.tamano);
  } else if (tamanos > 1) {
    partes.push(MENSAJES.tamanos);
  }
  return partes.join(' ');
}

function textoDeError(error: unknown): string {
  if (typeof error === 'string' && error.trim()) {
    return error;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Ocurrió un error al procesar el archivo.';
}
