import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';

import { ValidacionCampo } from '../validacion-campo';

type VistaCalendario = 'dias' | 'meses' | 'anios';

interface CeldaDia {
  clave: string;
  fecha: Date;
  numero: number;
  deshabilitado: boolean;
  seleccionado: boolean;
  enfocado: boolean;
  etiqueta: string;
}

interface CeldaMes {
  indice: number;
  nombre: string;
  deshabilitado: boolean;
  seleccionado: boolean;
  enfocado: boolean;
}

interface CeldaAnio {
  anio: number;
  deshabilitado: boolean;
  seleccionado: boolean;
  enfocado: boolean;
}

interface Vistas {
  dia: boolean;
  mes: boolean;
  anio: boolean;
}

const MESES_LARGOS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

@Component({
  selector: 'app-calendario',
  imports: [],
  templateUrl: './calendario.html',
  styleUrl: './calendario.css',
  host: {
    // El id vive en el input. Si también queda en el host, el `for` de la etiqueta apunta al componente.
    '[attr.id]': 'null',
  },
})
export class Calendario extends ValidacionCampo implements OnInit, OnChanges {
  private readonly elemento = inject(ElementRef<HTMLElement>);

  @Input({ required: true }) label = '';
  @Input() override id = 'calendario';
  /** `dd/mm/aaaa`, `mm/aaaa`, `mm` o `aaaa`, como `calendar-selection-format` del kit. */
  @Input() formato = 'dd/mm/aaaa';
  @Input() placeholder = '';
  /** Fecha mínima `aaaa-mm-dd` (`min-date` del kit). */
  @Input() min: string | null = null;
  /** Fecha máxima `aaaa-mm-dd` (`max-date` del kit). */
  @Input() max: string | null = null;
  @Output() valueChange = new EventEmitter<string>();

  readonly abierto = signal(false);
  readonly vista = signal<VistaCalendario>('dias');
  readonly cursor = signal(inicioDia(new Date()));
  readonly seleccion = signal<Date | null>(null);

  readonly mesesLargos = MESES_LARGOS;
  readonly diasCabecera = DIAS.map((nombre) => ({ nombre, abrev: nombre.slice(0, 2) }));

  ngOnInit(): void {
    this.aplicarValorExterno(this.valorActual);
  }

  ngOnChanges(cambios: SimpleChanges): void {
    if (cambios['value'] || cambios['min'] || cambios['max'] || cambios['formato']) {
      this.aplicarValorExterno(this.valorActual);
    }
  }

  get idDialogo(): string {
    return `${this.id}-dialogo`;
  }

  get placeholderVisible(): string {
    if (this.placeholder) {
      return this.placeholder;
    }
    const { dia, mes, anio } = this.vistas;
    if (mes && !dia && !anio) {
      return 'mm';
    }
    const partes: string[] = [];
    if (dia) {
      partes.push('dd');
    }
    if (mes) {
      partes.push('mm');
    }
    if (anio) {
      partes.push('aaaa');
    }
    return partes.join('/');
  }

  get titulo(): string {
    const fecha = this.cursor();
    if (this.vista() === 'dias') {
      return `${MESES_LARGOS[fecha.getMonth()]} ${fecha.getFullYear()}`;
    }
    if (this.vista() === 'meses') {
      return String(fecha.getFullYear());
    }
    const anios = ventanaAnios(fecha.getFullYear());
    return `${anios[0]} - ${anios[anios.length - 1]}`;
  }

  get soloMes(): boolean {
    const { dia, mes, anio } = this.vistas;
    return mes && !dia && !anio;
  }

  get filasDia(): CeldaDia[][] {
    const fecha = this.cursor();
    const anio = fecha.getFullYear();
    const mes = fecha.getMonth();
    const primero = new Date(anio, mes, 1);
    const desplazamiento = primero.getDay() === 0 ? 6 : primero.getDay() - 1;
    const inicio = new Date(anio, mes, 1 - desplazamiento);
    const total = desplazamiento + diasEnMes(anio, mes) < 36 ? 35 : 42;
    const celdas: CeldaDia[] = [];

    for (let i = 0; i < total; i++) {
      const dia = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i);
      celdas.push({
        clave: claveFecha(dia),
        fecha: dia,
        numero: dia.getDate(),
        deshabilitado: dia.getMonth() !== mes || !this.dentroDeRango(dia),
        seleccionado: mismaFecha(dia, this.seleccion()),
        enfocado: mismaFecha(dia, fecha),
        etiqueta: `${dia.getDate()} de ${MESES_LARGOS[dia.getMonth()].toLowerCase()} de ${dia.getFullYear()}`,
      });
    }

    return agrupar(celdas, 7);
  }

  get filasMes(): CeldaMes[][] {
    const anio = this.cursor().getFullYear();
    const celdas = MESES_CORTOS.map((nombre, indice) => ({
      indice,
      nombre,
      deshabilitado: this.mesFueraDeRango(anio, indice),
      seleccionado: this.mesSeleccionado(indice),
      enfocado: this.cursor().getMonth() === indice,
    }));
    return agrupar(celdas, 4);
  }

  get filasAnio(): CeldaAnio[][] {
    const anioCursor = this.cursor().getFullYear();
    const celdas = ventanaAnios(anioCursor).map((anio) => ({
      anio,
      deshabilitado: this.anioFueraDeRango(anio),
      seleccionado: this.seleccion()?.getFullYear() === anio,
      enfocado: anioCursor === anio,
    }));
    return agrupar(celdas, 4);
  }

  alternar(evento?: Event): void {
    evento?.preventDefault();
    evento?.stopPropagation();
    if (this.readOnly || this.disabled) {
      return;
    }
    if (this.abierto()) {
      this.cerrar(false);
      return;
    }
    this.abrir(false);
  }

  onInput(evento: Event): void {
    if (this.readOnly || this.disabled) {
      return;
    }
    this.valorActual = (evento.target as HTMLInputElement).value;
    this.valueChange.emit(this.valorActual);
  }

  onInputKeydown(evento: KeyboardEvent): void {
    if (this.readOnly || this.disabled) {
      return;
    }
    if (evento.key === 'Enter' || evento.key === ' ') {
      evento.preventDefault();
      this.abrir(true);
      return;
    }
    if (evento.key === 'Escape' && this.abierto()) {
      evento.preventDefault();
      this.cerrar(false);
      return;
    }
    if (evento.key === 'Tab' && evento.shiftKey) {
      this.cerrar(false);
    }
  }

  onBlur(): void {
    queueMicrotask(() => {
      const activo = document.activeElement;
      if (activo && this.elemento.nativeElement.contains(activo)) {
        return;
      }
      this.marcarTocado();
    });
  }

  onDialogoKeydown(evento: KeyboardEvent): void {
    if (evento.key === 'Escape') {
      evento.preventDefault();
      this.cerrar(true);
    }
  }

  onDiaKeydown(evento: KeyboardEvent, fecha: Date): void {
    switch (evento.key) {
      case 'ArrowRight':
        this.moverDia(1);
        break;
      case 'ArrowLeft':
        this.moverDia(-1);
        break;
      case 'ArrowDown':
        this.moverDia(7);
        break;
      case 'ArrowUp':
        this.moverDia(-7);
        break;
      case 'PageDown':
        evento.shiftKey ? this.moverAnio(1, true) : this.moverMes(1, true);
        break;
      case 'PageUp':
        evento.shiftKey ? this.moverAnio(-1, true) : this.moverMes(-1, true);
        break;
      case 'Home':
        this.irExtremoSemana(true);
        break;
      case 'End':
        this.irExtremoSemana(false);
        break;
      case 'Enter':
      case ' ':
        this.elegirDia(fecha);
        break;
      case 'Tab':
        if (!evento.shiftKey) {
          this.cerrar(false);
        }
        return;
      default:
        return;
    }
    evento.preventDefault();
    evento.stopPropagation();
  }

  onMesKeydown(evento: KeyboardEvent, indice: number): void {
    switch (evento.key) {
      case 'ArrowRight':
        this.moverMes(1, true);
        break;
      case 'ArrowLeft':
        this.moverMes(-1, true);
        break;
      case 'ArrowDown':
        this.moverMes(4, true);
        break;
      case 'ArrowUp':
        this.moverMes(-4, true);
        break;
      case 'Enter':
      case ' ':
        this.elegirMes(indice);
        break;
      case 'Tab':
        if (!evento.shiftKey) {
          this.cerrar(false);
        }
        return;
      default:
        return;
    }
    evento.preventDefault();
    evento.stopPropagation();
  }

  onAnioKeydown(evento: KeyboardEvent, anio: number): void {
    switch (evento.key) {
      case 'ArrowRight':
        this.moverAnio(1, true);
        break;
      case 'ArrowLeft':
        this.moverAnio(-1, true);
        break;
      case 'ArrowDown':
        this.moverAnio(4, true);
        break;
      case 'ArrowUp':
        this.moverAnio(-4, true);
        break;
      case 'Enter':
      case ' ':
        this.elegirAnio(anio);
        break;
      case 'Tab':
        if (!evento.shiftKey) {
          this.cerrar(false);
        }
        return;
      default:
        return;
    }
    evento.preventDefault();
    evento.stopPropagation();
  }

  subirVista(): void {
    if (this.vista() === 'dias') {
      this.vista.set('meses');
      return;
    }
    if (this.vista() === 'meses' && !this.soloMes) {
      this.vista.set('anios');
    }
  }

  moverMes(delta: number, limitar = false): void {
    const actual = this.cursor();
    const destino = new Date(actual.getFullYear(), actual.getMonth() + delta, 1);
    if (limitar && this.mesFueraDeRango(destino.getFullYear(), destino.getMonth())) {
      return;
    }
    this.cursor.set(fechaEnMes(destino.getFullYear(), destino.getMonth(), actual.getDate()));
    if (limitar) {
      this.enfocar();
    }
  }

  moverAnio(delta: number, limitar = false): void {
    const anio = this.cursor().getFullYear() + delta;
    if (limitar && this.anioFueraDeRango(anio)) {
      return;
    }
    const actual = this.cursor();
    this.cursor.set(fechaEnMes(anio, actual.getMonth(), actual.getDate()));
    if (limitar) {
      this.enfocar();
    }
  }

  elegirDia(fecha: Date): void {
    if (fecha.getMonth() !== this.cursor().getMonth() || !this.dentroDeRango(fecha)) {
      return;
    }
    this.confirmar(fecha);
  }

  elegirMes(indice: number): void {
    const actual = this.cursor();
    if (this.mesFueraDeRango(actual.getFullYear(), indice)) {
      return;
    }
    const siguiente = fechaEnMes(actual.getFullYear(), indice, actual.getDate());
    this.cursor.set(siguiente);
    if (this.vistas.dia) {
      this.vista.set('dias');
      this.enfocar();
      return;
    }
    this.confirmar(new Date(actual.getFullYear(), indice, 1));
  }

  elegirAnio(anio: number): void {
    if (this.anioFueraDeRango(anio)) {
      return;
    }
    const actual = this.cursor();
    this.cursor.set(fechaEnMes(anio, actual.getMonth(), actual.getDate()));
    if (this.vistas.mes) {
      this.vista.set('meses');
      this.enfocar();
      return;
    }
    this.confirmar(new Date(anio, 0, 1));
  }

  @HostListener('document:click', ['$event'])
  cerrarSiClickFuera(evento: MouseEvent): void {
    if (!this.abierto()) {
      return;
    }
    const destino = evento.target as Node | null;
    if (destino && !this.elemento.nativeElement.contains(destino)) {
      this.abierto.set(false);
      this.marcarTocado();
    }
  }

  private get vistas(): Vistas {
    const formato = (this.formato || '').toLowerCase();
    let dia = formato.includes('dd');
    let mes = formato.includes('mm');
    let anio = formato.includes('aaaa');
    if (!mes && !anio) {
      dia = true;
    }
    if (dia) {
      mes = true;
      anio = true;
    }
    return { dia, mes, anio };
  }

  private get fechaMin(): Date | null {
    return parsearIso(this.min);
  }

  private get fechaMax(): Date | null {
    return parsearIso(this.max);
  }

  private abrir(desdeTeclado: boolean): void {
    if (this.readOnly || this.disabled || this.abierto()) {
      return;
    }
    this.sincronizarAlAbrir();
    this.vista.set(this.vistaInicial());
    this.abierto.set(true);
    if (desdeTeclado) {
      this.enfocar();
    }
  }

  private cerrar(enfocarInput: boolean): void {
    this.abierto.set(false);
    if (!enfocarInput) {
      return;
    }
    setTimeout(() => {
      const campo = this.elemento.nativeElement.querySelector('input.btn-dropdown') as HTMLInputElement | null;
      campo?.focus();
    });
  }

  private vistaInicial(): VistaCalendario {
    if (this.vistas.dia) {
      return 'dias';
    }
    if (this.vistas.mes) {
      return 'meses';
    }
    return 'anios';
  }

  private moverDia(delta: number): void {
    const candidata = sumarDias(this.cursor(), delta);
    if (!this.dentroDeRango(candidata)) {
      return;
    }
    this.cursor.set(candidata);
    this.enfocar();
  }

  private irExtremoSemana(inicio: boolean): void {
    const actual = this.cursor();
    const dia = actual.getDay();
    const hastaLunes = dia === 0 ? -6 : 1 - dia;
    const candidata = sumarDias(actual, inicio ? hastaLunes : hastaLunes + 6);
    if (!this.dentroDeRango(candidata)) {
      return;
    }
    this.cursor.set(candidata);
    this.enfocar();
  }

  private confirmar(fecha: Date): void {
    if (!this.dentroDeRango(fecha)) {
      return;
    }
    const normal = inicioDia(fecha);
    this.seleccion.set(normal);
    this.cursor.set(normal);
    this.valorActual = this.formatear(normal);
    this.marcarTocado();
    this.valueChange.emit(this.valorActual);
    this.cerrar(true);
  }

  private aplicarValorExterno(texto: string): void {
    const fecha = this.parsear(texto);
    if (fecha && this.dentroDeRango(fecha)) {
      const normal = inicioDia(fecha);
      this.seleccion.set(normal);
      this.cursor.set(normal);
      return;
    }
    this.seleccion.set(null);
    if (!this.abierto()) {
      this.cursor.set(this.fechaInicialCursor());
    }
  }

  private sincronizarAlAbrir(): void {
    const fecha = this.parsear(this.valorActual);
    if (!fecha || !this.dentroDeRango(fecha)) {
      if (this.valorActual.trim()) {
        this.valorActual = '';
        this.valueChange.emit('');
      }
      this.seleccion.set(null);
      this.cursor.set(this.fechaInicialCursor());
      return;
    }
    const normal = inicioDia(fecha);
    this.seleccion.set(normal);
    this.cursor.set(normal);
    const texto = this.formatear(normal);
    if (texto !== this.valorActual) {
      this.valorActual = texto;
      this.valueChange.emit(texto);
    }
  }

  private fechaInicialCursor(): Date {
    const hoy = inicioDia(new Date());
    const min = this.fechaMin;
    const max = this.fechaMax;
    if (min && hoy < min) {
      return min;
    }
    if (max && hoy > max) {
      return max;
    }
    return hoy;
  }

  private dentroDeRango(fecha: Date): boolean {
    if (this.vistas.dia) {
      const dia = inicioDia(fecha);
      const min = this.fechaMin;
      const max = this.fechaMax;
      if (min && dia < min) {
        return false;
      }
      if (max && dia > max) {
        return false;
      }
      return true;
    }
    if (this.vistas.mes) {
      return !this.mesFueraDeRango(fecha.getFullYear(), fecha.getMonth());
    }
    return !this.anioFueraDeRango(fecha.getFullYear());
  }

  private mesFueraDeRango(anio: number, mes: number): boolean {
    const min = this.fechaMin;
    const max = this.fechaMax;
    if (min && (anio < min.getFullYear() || (anio === min.getFullYear() && mes < min.getMonth()))) {
      return true;
    }
    if (max && (anio > max.getFullYear() || (anio === max.getFullYear() && mes > max.getMonth()))) {
      return true;
    }
    return false;
  }

  private anioFueraDeRango(anio: number): boolean {
    const min = this.fechaMin?.getFullYear();
    const max = this.fechaMax?.getFullYear();
    if (min != null && anio < min) {
      return true;
    }
    if (max != null && anio > max) {
      return true;
    }
    return false;
  }

  private mesSeleccionado(indice: number): boolean {
    const seleccion = this.seleccion();
    if (!seleccion || seleccion.getMonth() !== indice) {
      return false;
    }
    if (this.vistas.anio) {
      return seleccion.getFullYear() === this.cursor().getFullYear();
    }
    return true;
  }

  private parsear(texto: string): Date | null {
    const valor = texto.trim();
    if (!valor) {
      return null;
    }
    const { dia, mes, anio } = this.vistas;
    if (mes && !dia && !anio) {
      const indice = MESES_LARGOS.findIndex((nombre) => nombre.toLowerCase() === valor.toLowerCase());
      if (indice >= 0) {
        return new Date(this.cursor().getFullYear(), indice, 1);
      }
      const numero = Number(valor);
      if (Number.isInteger(numero) && numero >= 1 && numero <= 12) {
        return new Date(this.cursor().getFullYear(), numero - 1, 1);
      }
      return null;
    }

    const partes = valor.split('/');
    if (dia && partes.length === 3) {
      return fechaSiCuadra(Number(partes[2]), Number(partes[1]) - 1, Number(partes[0]));
    }
    if (!dia && mes && anio && partes.length === 2) {
      return fechaSiCuadra(Number(partes[1]), Number(partes[0]) - 1, 1);
    }
    if (anio && !mes && Number.isInteger(Number(partes[0]))) {
      return fechaSiCuadra(Number(partes[0]), 0, 1);
    }
    return null;
  }

  private formatear(fecha: Date): string {
    const { dia, mes, anio } = this.vistas;
    if (mes && !dia && !anio) {
      return MESES_LARGOS[fecha.getMonth()];
    }
    const partes: string[] = [];
    if (dia) {
      partes.push(dosDigitos(fecha.getDate()));
    }
    if (mes) {
      partes.push(dosDigitos(fecha.getMonth() + 1));
    }
    if (anio) {
      partes.push(String(fecha.getFullYear()));
    }
    return partes.join('/');
  }

  private enfocar(): void {
    setTimeout(() => {
      const raiz = this.elemento.nativeElement;
      if (!raiz.isConnected) {
        return;
      }
      const celda = raiz.querySelector('.dropdown-options-govco button[tabindex="0"]') as HTMLElement | null;
      celda?.focus();
    });
  }
}

function inicioDia(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

function diasEnMes(anio: number, mes: number): number {
  return new Date(anio, mes + 1, 0).getDate();
}

function fechaEnMes(anio: number, mes: number, dia: number): Date {
  return new Date(anio, mes, Math.min(dia, diasEnMes(anio, mes)));
}

function sumarDias(fecha: Date, dias: number): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);
}

function mismaFecha(a: Date | null, b: Date | null): boolean {
  if (!a || !b) {
    return false;
  }
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function claveFecha(fecha: Date): string {
  return `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;
}

function dosDigitos(numero: number): string {
  return numero.toString().padStart(2, '0');
}

function fechaSiCuadra(anio: number, mes: number, dia: number): Date | null {
  if (!Number.isInteger(anio) || !Number.isInteger(mes) || !Number.isInteger(dia)) {
    return null;
  }
  const fecha = new Date(anio, mes, dia);
  if (fecha.getFullYear() !== anio || fecha.getMonth() !== mes || fecha.getDate() !== dia) {
    return null;
  }
  return fecha;
}

function parsearIso(valor: string | null): Date | null {
  if (!valor) {
    return null;
  }
  const partes = valor.split('-');
  if (partes.length !== 3) {
    return null;
  }
  return fechaSiCuadra(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]));
}

function ventanaAnios(anio: number): number[] {
  const base = anio - (anio % 10);
  const resto = (base % 100) % 4;
  const inicio = resto === 0 ? base : base - 2;
  return Array.from({ length: 12 }, (_, indice) => inicio + indice);
}

function agrupar<T>(items: T[], tamano: number): T[][] {
  const filas: T[][] = [];
  for (let i = 0; i < items.length; i += tamano) {
    filas.push(items.slice(i, i + tamano));
  }
  return filas;
}
