import { Component, EventEmitter, Input, Output } from '@angular/core';

import { VisitaCampo } from '../../../../core/interfaces/visita.interface';
import { IMAGEN_ACCEPT } from '../../../../core/services/validador-imagen.service';
import { Button } from '../../../../shared/components/button/button';
import { EditorImagenVisita } from '../editor-imagen-visita/editor-imagen-visita';

@Component({
  selector: 'app-campo-imagen',
  imports: [Button, EditorImagenVisita],
  templateUrl: './campo-imagen.html',
  styleUrl: './campo-imagen.css',
})
export class CampoImagen {
  @Input({ required: true }) campo!: VisitaCampo;
  @Input({ required: true }) etiqueta = '';
  @Input() ocultarEtiqueta = false;
  @Input() nombre = '';
  @Input() vistaPrevia: string | null = null;
  @Input() urlGuardada: string | null = null;
  @Input() noDisponible = false;
  /** Modo observación: se ve la imagen guardada pero no se puede cambiar. */
  @Input() bloqueado = false;
  /** Imagen cargada en el editor; mientras no sea null el editor reemplaza la vista previa. */
  @Input() imagenEdicion: Blob | null = null;
  /** Se está preparando la edición (descargando la imagen guardada). */
  @Input() preparandoEdicion = false;
  /** El campo tiene una imagen guardada en saul3 (aunque todavía no se haya podido mostrar). */
  @Input() tieneGuardada = false;
  /**
   * Reglas de los botones de estado para eliminar: visitador asignado (pendientevisita/devuelto)
   * o revisor (pendienteverificar). Las calcula `Gestion`; saul3 las valida de nuevo.
   */
  @Input() permitirEliminar = false;
  /** Se está eliminando la imagen guardada (evita dobles clics). */
  @Input() eliminando = false;

  readonly accept = IMAGEN_ACCEPT;

  get editable(): boolean {
    return !this.campo.soloLectura && !this.bloqueado;
  }

  get editando(): boolean {
    return this.imagenEdicion !== null;
  }

  /** Hay una imagen visible que se puede editar: recién seleccionada o guardada y disponible. */
  get puedeEditar(): boolean {
    return this.editable && !this.editando && (!!this.vistaPrevia || (!!this.urlGuardada && !this.noDisponible));
  }

  @Output() archivoChange = new EventEmitter<Event>();
  @Output() quitar = new EventEmitter<void>();
  @Output() noDisponibleChange = new EventEmitter<void>();
  @Output() blurred = new EventEmitter<void>();
  @Output() editar = new EventEmitter<void>();
  @Output() edicionGuardada = new EventEmitter<File>();
  @Output() edicionCancelada = new EventEmitter<void>();
  @Output() eliminar = new EventEmitter<void>();

  /**
   * Eliminar solo aplica a una imagen ya guardada, con el campo editable, fuera del editor
   * y sin una foto nueva subiéndose. saul3 vuelve a validar (permiso y estado de la visita).
   */
  get puedeEliminar(): boolean {
    return (
      this.permitirEliminar && this.editable && !this.editando && !this.vistaPrevia && this.tieneGuardada
    );
  }
}
