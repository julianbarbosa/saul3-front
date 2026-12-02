import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { VisitaCampo } from '../../../../core/interfaces/visita.interface';
import { IMAGEN_ACCEPT } from '../../../../core/services/validador-imagen.service';
import { Button } from '../../../../shared/components/button/button';
import { EditorImagenVisita } from '../editor-imagen-visita/editor-imagen-visita';

@Component({
  selector: 'app-campo-imagen',
  imports: [Button, EditorImagenVisita],
  templateUrl: './campo-imagen.html',
  styleUrl: './campo-imagen.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CampoImagen {
  readonly campo = input.required<VisitaCampo>();
  readonly etiqueta = input.required<string>();
  readonly ocultarEtiqueta = input(false);
  readonly nombre = input('');
  readonly vistaPrevia = input<string | null>(null);
  readonly urlGuardada = input<string | null>(null);
  readonly noDisponible = input(false);
  /** Modo observación: se ve la imagen guardada pero no se puede cambiar. */
  readonly bloqueado = input(false);
  /** Imagen cargada en el editor; mientras no sea null el editor reemplaza la vista previa. */
  readonly imagenEdicion = input<Blob | null>(null);
  /** Se está preparando la edición (descargando la imagen guardada). */
  readonly preparandoEdicion = input(false);

  readonly accept = IMAGEN_ACCEPT;

  get editable(): boolean {
    return !this.campo().soloLectura && !this.bloqueado();
  }

  get editando(): boolean {
    return this.imagenEdicion() !== null;
  }

  /** Hay una imagen visible que se puede editar: recién seleccionada o guardada y disponible. */
  get puedeEditar(): boolean {
    return (
      this.editable &&
      !this.editando &&
      (!!this.vistaPrevia() || (!!this.urlGuardada() && !this.noDisponible()))
    );
  }

  readonly archivoChange = output<Event>();
  readonly quitar = output<void>();
  readonly noDisponibleChange = output<void>();
  readonly blurred = output<void>();
  readonly editar = output<void>();
  readonly edicionGuardada = output<File>();
  readonly edicionCancelada = output<void>();
}
