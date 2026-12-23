import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  EventEmitter,
  inject,
  Injector,
  Input,
  Output,
  signal,
} from '@angular/core';

import {
  CatalogosDireccion,
  CoincidenciaNomenclatura,
  COMPONENTES_DIRECCION_VACIOS,
  ComponentesDireccion,
  DireccionNormalizada,
  DireccionPredio,
  DireccionSeleccionada,
  OpcionCatalogo,
  VerificacionIaDireccion,
} from '../../../core/interfaces/nomenclatura.interface';
import { NomenclaturaService } from '../../../core/services/nomenclatura.service';
import { Button } from '../button/button';
import { Notificacion } from '../notificacion/notificacion';
import { Select, SelectOption } from '../select/select';
import { ValidacionCampo } from '../validacion-campo';

type CampoTexto = Exclude<keyof ComponentesDireccion, 'bisVia' | 'bisCruce'>;
type CampoBis = 'bisVia' | 'bisCruce';

/** Opción elegida en el resultado: un registro de nomenclatura o la dirección como nueva. */
export const OPCION_DIRECCION_NUEVA = 'nueva';

/**
 * `inicio`: ventana pequeña para escribir la dirección o el NPN.
 * `resultado`: la dirección es válida; solo se muestra para agregarla.
 * `formulario`: todos los componentes, cuando no se pudo validar o el usuario quiere corregir.
 */
type PasoDireccion = 'inicio' | 'resultado' | 'formulario';

/**
 * Campo de dirección con el plugin de nomenclatura (reemplaza el plugin del DAPM de SAUL).
 * El campo es de solo lectura: la dirección se arma en la ventana con los catálogos de nomenclatura,
 * el backend la normaliza con las reglas del DAPM y la busca en la tabla nomenclatura.
 * Se puede usar aunque no esté registrada, como en SAUL.
 */
@Component({
  selector: 'app-input-direccion',
  imports: [Button, Notificacion, Select],
  templateUrl: './input-direccion.html',
  styleUrls: ['../campo-formulario.css', './input-direccion.css'],
})
export class InputDireccion extends ValidacionCampo {
  private readonly nomenclatura = inject(NomenclaturaService);
  private readonly injector = inject(Injector);

  @Input({ required: true }) label = '';
  @Input() override id = 'input-direccion';
  @Input() placeholder = 'Clic para ingresar la dirección';
  @Input() ocultarEtiqueta = false;
  /**
   * Permite escribir la dirección en el campo.
   * El botón sigue abriendo la ventana de nomenclatura.
   */
  @Input() editable = false;
  /** Valor guardado en el campo (dirección + información adicional). */
  @Output() valueChange = new EventEmitter<string>();
  /** Todos los datos de la dirección elegida (NPN, predio, nomenclatura). */
  @Output() seleccion = new EventEmitter<DireccionSeleccionada>();

  readonly abierto = signal(false);
  readonly paso = signal<PasoDireccion>('inicio');
  /** Direcciones del predio cuando se buscó por NPN y tiene más de una. */
  readonly direccionesPredio = signal<DireccionPredio[]>([]);
  readonly catalogos = signal<CatalogosDireccion | null>(null);
  readonly componentes = signal<ComponentesDireccion>({ ...COMPONENTES_DIRECCION_VACIOS });
  readonly textoLibre = signal('');
  readonly complementoTipo = signal('');
  readonly complementoValor = signal('');
  readonly dudas = signal<string[]>([]);
  readonly errores = signal<string[]>([]);
  readonly resultado = signal<DireccionNormalizada | null>(null);
  readonly opcionElegida = signal<string>('');
  readonly cargando = signal(false);
  /** Verificación de la IA sobre la última interpretación; null si está inactiva. */
  readonly verificacionIa = signal<VerificacionIaDireccion | null>(null);

  readonly opcionNueva = OPCION_DIRECCION_NUEVA;

  /** El campo de solo lectura abre la ventana al pulsarlo. Si es editable, solo lo hace el botón. */
  alPulsarCampo(): void {
    if (this.editable && !this.readOnly) {
      return;
    }
    this.abrir();
  }

  escribir(evento: Event): void {
    if (!this.editable || this.readOnly) {
      return;
    }
    this.registrarEntrada(evento);
    this.valueChange.emit(this.valorActual);
  }

  abrir(): void {
    if (this.readOnly) {
      return;
    }
    this.reiniciar();
    this.abierto.set(true);
    this.cargarCatalogos();
    // Siempre abre en la ventana de ingreso: la dirección actual queda escrita y seleccionada
    // para corregirla o reemplazarla; solo se interpreta cuando el usuario da «Interpretar».
    this.textoLibre.set(this.valorActual.trim());
    this.seleccionarTexto();
  }

  cerrar(): void {
    this.abierto.set(false);
    this.marcarTocado();
  }

  opciones(catalogo: keyof CatalogosDireccion): OpcionCatalogo[] {
    return this.catalogos()?.[catalogo] ?? [];
  }

  opcionesPara(catalogo: keyof CatalogosDireccion, porEstandar = false): SelectOption[] {
    return this.opciones(catalogo).map((opcion) => ({
      value: opcion.estandar,
      label: porEstandar ? opcion.estandar : opcion.texto || opcion.estandar,
    }));
  }

  fijarComponente(campo: CampoTexto, valor: string): void {
    this.actualizarComponentes({ [campo]: valor });
  }

  fijarComplemento(valor: string): void {
    this.complementoTipo.set(valor);
  }

  cambiarTexto(campo: CampoTexto, evento: Event): void {
    const valor = (evento.target as HTMLInputElement | HTMLSelectElement).value;
    this.actualizarComponentes({ [campo]: valor });
  }

  cambiarBis(campo: CampoBis, evento: Event): void {
    this.actualizarComponentes({ [campo]: (evento.target as HTMLInputElement).checked });
  }

  cambiarTextoLibre(evento: Event): void {
    this.textoLibre.set((evento.target as HTMLInputElement).value);
  }

  cambiarComplementoTipo(evento: Event): void {
    this.complementoTipo.set((evento.target as HTMLSelectElement).value);
  }

  cambiarComplementoValor(evento: Event): void {
    this.complementoValor.set((evento.target as HTMLInputElement).value);
  }

  /** Agrega "AP 301" a la información adicional (abreviatura estándar del catálogo + valor). */
  agregarComplemento(): void {
    const tipo = this.complementoTipo();
    const valor = this.complementoValor().trim().toUpperCase();
    if (!tipo || !valor) {
      return;
    }
    const actual = this.componentes().informacionAdicional.trim();
    this.actualizarComponentes({
      informacionAdicional: [actual, tipo, valor].filter(Boolean).join(' '),
    });
    this.complementoTipo.set('');
    this.complementoValor.set('');
  }

  /** Pasa al formulario completo sin interpretar (ingreso manual). */
  ingresarManual(): void {
    this.dudas.set([]);
    this.errores.set([]);
    this.direccionesPredio.set([]);
    this.paso.set('formulario');
  }

  /** Abre todos los componentes para corregir una dirección ya validada. */
  corregir(): void {
    this.paso.set('formulario');
  }

  /** Vuelve a la ventana inicial para escribir otra dirección o NPN. */
  volverAlInicio(): void {
    const texto = this.textoLibre();
    this.reiniciar();
    this.textoLibre.set(texto);
  }

  /** Usa una dirección registrada del predio: la valida y, si es válida, la muestra lista para agregar. */
  elegirDireccionPredio(direccion: DireccionPredio): void {
    this.componentes.set({ ...COMPONENTES_DIRECCION_VACIOS, ...direccion.componentes });
    this.direccionesPredio.set([]);
    this.dudas.set([]);
    this.paso.set('resultado');
    this.validarDireccion(String(direccion.idNomenclatura));
  }

  /**
   * Interpreta lo escrito en la ventana inicial con las reglas del backend:
   * - NPN: trae las direcciones registradas del predio.
   * - Dirección: la separa en componentes (y, si la IA está activa, el backend la verifica).
   * Si no se entiende, se queda en la ventana inicial con el motivo.
   */
  interpretar(): void {
    const texto = this.textoLibre().trim();
    if (!texto) {
      return;
    }
    this.cargando.set(true);
    this.errores.set([]);
    this.verificacionIa.set(null);
    this.direccionesPredio.set([]);
    this.nomenclatura.interpretar(texto).subscribe({
      next: (interpretacion) => {
        this.cargando.set(false);
        this.dudas.set(interpretacion.dudas);
        if (interpretacion.tipo === 'npn') {
          this.mostrarDireccionesPredio(interpretacion.direccionesPredio);
          return;
        }
        if (!interpretacion.componentes.via) {
          // No se reconoció ni el tipo de vía: se queda en la ventana inicial con el motivo.
          if (interpretacion.dudas.length === 0) {
            this.dudas.set([
              'No fue posible interpretar la dirección. Revísela o ingrésela manualmente.',
            ]);
          }
          return;
        }
        this.componentes.set({ ...COMPONENTES_DIRECCION_VACIOS, ...interpretacion.componentes });
        // Válida: solo el resultado para agregarla. Incompleta o con errores: todos los componentes.
        this.paso.set(interpretacion.normalizada ? 'resultado' : 'formulario');
        const verificacion = interpretacion.verificacionIa;
        this.verificacionIa.set(
          verificacion && verificacion.estado !== 'inactiva' ? verificacion : null,
        );
        this.mostrarResultado(interpretacion.normalizada);
        if (this.puedeConfirmarDeUna()) {
          this.usar();
        }
      },
      error: (error: unknown) => this.mostrarError(error),
    });
  }

  /**
   * Arma la dirección con las reglas del DAPM y la busca en la tabla nomenclatura.
   * `preferida`: registro de nomenclatura que se deja marcado (el elegido por NPN).
   */
  validarDireccion(preferida?: string): void {
    this.cargando.set(true);
    this.errores.set([]);
    this.nomenclatura.normalizar(this.componentes()).subscribe({
      next: (normalizada) => {
        this.cargando.set(false);
        this.mostrarResultado(normalizada, preferida);
      },
      error: (error: unknown) => this.mostrarError(error),
    });
  }

  elegirOpcion(opcion: string): void {
    this.opcionElegida.set(opcion);
  }

  claveCoincidencia(coincidencia: CoincidenciaNomenclatura): string {
    return String(coincidencia.idNomenclatura);
  }

  puedeUsar(): boolean {
    return this.resultado() !== null && this.opcionElegida() !== '' && !this.cargando();
  }

  /** Entrega la dirección al formulario con el mismo valor que guardaba SAUL: dirección + información adicional. */
  usar(): void {
    const resultado = this.resultado();
    if (!resultado || !this.puedeUsar()) {
      return;
    }
    const coincidencia =
      resultado.coincidencias.find((c) => this.claveCoincidencia(c) === this.opcionElegida()) ??
      null;
    const direccion = coincidencia?.direccion ?? resultado.direccion;
    const informacionAdicional = (
      coincidencia?.informacionAdicional ?? resultado.informacionAdicional
    ).trim();
    const valor = [direccion, informacionAdicional].filter(Boolean).join(' ');

    this.valorActual = valor;
    this.valueChange.emit(valor);
    this.seleccion.emit({
      valor,
      direccion,
      direccionVisual: coincidencia?.direccionVisual ?? resultado.direccionVisual,
      informacionAdicional,
      idNomenclatura: coincidencia?.idNomenclatura ?? null,
      idPredio: coincidencia?.idPredio ?? null,
      npn: coincidencia?.npn ?? null,
    });
    this.cerrar();
  }

  private seleccionarTexto(): void {
    afterNextRender(
      () => {
        const campo = document.getElementById(`${this.id}-texto`) as HTMLInputElement | null;
        campo?.focus();
        campo?.select();
      },
      { injector: this.injector },
    );
  }

  private cargarCatalogos(): void {
    if (this.catalogos()) {
      return;
    }
    this.nomenclatura.listarCatalogos().subscribe({
      next: (catalogos) => this.catalogos.set(catalogos),
      error: () =>
        this.errores.set([
          'No fue posible cargar los catálogos de nomenclatura. Intente de nuevo.',
        ]),
    });
  }

  private actualizarComponentes(cambios: Partial<ComponentesDireccion>): void {
    this.componentes.update((actuales) => ({ ...actuales, ...cambios }));
    // Si cambia algún componente, hay que volver a validar antes de usar la dirección.
    this.resultado.set(null);
    this.opcionElegida.set('');
  }

  /** Una sola opción y nada que revisar: se agrega sin un clic más. */
  private puedeConfirmarDeUna(): boolean {
    const resultado = this.resultado();
    if (!resultado || !this.puedeUsar() || this.dudas().length > 0) {
      return false;
    }
    if (this.verificacionIa()?.estado === 'diferente') {
      return false;
    }
    return resultado.coincidencias.length <= 1;
  }

  private mostrarDireccionesPredio(direcciones: DireccionPredio[]): void {
    if (direcciones.length === 1) {
      this.elegirDireccionPredio(direcciones[0]);
      return;
    }
    this.direccionesPredio.set(direcciones);
  }

  private mostrarResultado(normalizada: DireccionNormalizada | null, preferida?: string): void {
    this.resultado.set(normalizada);
    if (!normalizada) {
      this.opcionElegida.set('');
      return;
    }
    const claves = normalizada.coincidencias.map((c) => this.claveCoincidencia(c));
    const elegida = preferida && claves.includes(preferida) ? preferida : claves[0];
    this.opcionElegida.set(elegida ?? OPCION_DIRECCION_NUEVA);
  }

  private mostrarError(error: unknown): void {
    this.cargando.set(false);
    // Si la dirección no pasa la validación, se muestran todos los componentes para corregirla.
    if (this.paso() === 'resultado') {
      this.paso.set('formulario');
    }
    this.resultado.set(null);
    this.opcionElegida.set('');
    this.errores.set(this.mensajesDeError(error));
  }

  /** 422 de Laravel: `{ message, errors: { campo: [mensajes] } }`. Otros errores: mensaje genérico. */
  private mensajesDeError(error: unknown): string[] {
    if (error instanceof HttpErrorResponse && error.status === 422) {
      const errores = (error.error?.errors ?? {}) as Record<string, string[]>;
      const mensajes = Object.values(errores).flat();
      return mensajes.length > 0 ? mensajes : [String(error.error?.message ?? 'Datos no válidos.')];
    }
    return ['No fue posible validar la dirección en este momento. Intente de nuevo.'];
  }

  private reiniciar(): void {
    this.componentes.set({ ...COMPONENTES_DIRECCION_VACIOS });
    this.textoLibre.set('');
    this.complementoTipo.set('');
    this.complementoValor.set('');
    this.dudas.set([]);
    this.errores.set([]);
    this.resultado.set(null);
    this.opcionElegida.set('');
    this.cargando.set(false);
    this.verificacionIa.set(null);
    this.direccionesPredio.set([]);
    this.paso.set('inicio');
  }
}
