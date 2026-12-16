import { Component, computed, input, output } from '@angular/core';

import { VisitaCampo } from '../../../../core/interfaces/visita.interface';
import { DireccionSeleccionada } from '../../../../core/interfaces/nomenclatura.interface';
import { Barrio } from '../../../../core/services/catastro.service';
import { Calendario } from '../../../../shared/components/calendario/calendario';
import { InputDireccion } from '../../../../shared/components/input-direccion/input-direccion';
import { InputText } from '../../../../shared/components/input-text/input-text';
import { Select } from '../../../../shared/components/select/select';
import { Textarea } from '../../../../shared/components/textarea/textarea';
import { MENSAJE_CAMPO_REQUERIDO } from '../../../../shared/components/validacion-campo';
import { SeleccionBarrio } from '../../utils/barrio-visita';
import {
  controlCampo,
  fechaParaGuardar,
  opcionesSelect,
  tipoInput,
  valorCampo,
  valorFecha,
  valorInput,
} from '../../utils/campo-visita';
import { CampoBarrioVisita } from '../campo-barrio-visita/campo-barrio-visita';

/**
 * Pinta un campo del formulario de visita con el control que le corresponde (barrio, dirección,
 * lista, fecha, texto largo o input). Las imágenes las pinta `app-campo-imagen`.
 *
 * No guarda nada: avisa `valorChange` cuando cambia el valor y `guardar` cuando hay que
 * enviarlo a saul3. Cada control guarda en el mismo momento que en SAUL:
 * - lista y texto largo: al salir del campo;
 * - input: al salir, salvo `hora`, que guarda al cambiar (ng-change en SAUL);
 * - dirección: al elegirla en el plugin;
 * - fecha: cuando está completa y es distinta de la guardada.
 *
 * El campo llega por referencia y la gestión le cambia `valor`; por eso los valores se leen
 * con funciones en la plantilla y no con `computed`.
 */
@Component({
  selector: 'app-campo-visita',
  imports: [CampoBarrioVisita, Calendario, InputDireccion, InputText, Select, Textarea],
  templateUrl: './campo-visita.html',
})
export class CampoVisita {
  readonly campo = input.required<VisitaCampo>();
  readonly etiqueta = input.required<string>();
  /** En las tablas la etiqueta queda solo para lectores de pantalla. */
  readonly ocultarEtiqueta = input(false);
  readonly soloLectura = input(false);
  readonly requerido = input(false);
  /** Mostrar el estado de validación aunque el usuario no haya pasado por el campo. */
  readonly validar = input(false);
  /** Barrios de catastro (campo de barrio). */
  readonly barrios = input<readonly Barrio[]>([]);
  /** Visitas en proceso con la misma dirección (campo de dirección). */
  readonly totalDuplicados = input(0);
  /** «Área» que llena la calculadora: no se escribe a mano. */
  readonly calculado = input(false);
  /** Error propio del campo (calculadora de «Dimensiones»). */
  readonly error = input('');
  readonly placeholder = input('');

  readonly valorChange = output<string>();
  readonly guardar = output<void>();
  readonly barrioElegido = output<SeleccionBarrio>();
  readonly direccionElegida = output<DireccionSeleccionada>();
  readonly verDuplicados = output<void>();

  readonly control = computed(() => controlCampo(this.campo()));
  readonly id = computed(() => `campo-${this.campo().id}`);

  readonly valorCampo = valorCampo;
  readonly valorFecha = valorFecha;
  readonly valorInput = valorInput;
  readonly opcionesSelect = opcionesSelect;
  readonly tipoInput = tipoInput;

  mensajeError(): string {
    return this.error() || MENSAJE_CAMPO_REQUERIDO;
  }

  /** Guarda la dirección elegida en el plugin (dirección + información adicional, como en SAUL). */
  cambiarDireccion(valor: string): void {
    this.cambiarYGuardar(valor);
  }

  /** app-calendario avisa en cada cambio; se guarda solo la fecha completa y distinta. */
  cambiarFecha(texto: string): void {
    const iso = fechaParaGuardar(this.campo(), texto);
    if (iso !== null) {
      this.cambiarYGuardar(iso);
    }
  }

  /** `hora` guarda al cambiar; los demás inputs guardan al perder el foco. */
  cambiarInput(valor: string): void {
    if (this.campo().tipo === 'hora') {
      this.cambiarYGuardar(valor);
    }
  }

  salirInput(): void {
    if (this.campo().tipo !== 'hora') {
      this.guardar.emit();
    }
  }

  private cambiarYGuardar(valor: string): void {
    if (this.soloLectura()) {
      return;
    }
    this.valorChange.emit(valor);
    this.guardar.emit();
  }
}
