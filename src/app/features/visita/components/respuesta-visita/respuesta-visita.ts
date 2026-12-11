import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, linkedSignal, model, signal } from '@angular/core';

import { VisitaService } from '../../../../core/services/visita.service';
import { ModalMensajeComponent } from '../../../../shared/components/modal-mensaje/modal-mensaje';
import { Textarea } from '../../../../shared/components/textarea/textarea';

/** Mismo límite del backend (columna `text` de MySQL). */
export const RESPUESTA_SOLICITANTE_MAXIMO = 65535;

/**
 * Cuadros «Comentarios internos del proceso» y «Respuesta a solicitante» (SAUL registrarVisita).
 *
 * - Respuesta a solicitante: se guarda al salir del cuadro, como en SAUL (`visita.respuesta`).
 * - Comentarios internos: SAUL no los guarda solos; viajan con el cambio de estado
 *   (Devolver / Pasar a firma / Firmar) y quedan en el historial de la solicitud.
 *   Por eso el texto se expone con `comentarioInterno` (two-way) para quien haga ese cambio.
 */
@Component({
  selector: 'app-respuesta-visita',
  imports: [ModalMensajeComponent, Textarea],
  templateUrl: './respuesta-visita.html',
  styleUrl: './respuesta-visita.css',
})
export class RespuestaVisita {
  private readonly visitaService = inject(VisitaService);

  readonly idVisita = input.required<number>();
  /** Valor guardado en la visita (`respuesta` del GET /visita/{id}). */
  readonly respuestaGuardada = input<string | null>(null);
  /** SAUL oculta la respuesta en las visitas anexo de LIOEP. */
  readonly muestraRespuesta = input(true);
  /** Modo observación o visita emitida: solo lectura. */
  readonly bloqueado = input(false);

  readonly comentarioInterno = model('');

  /** Último valor que quedó en el servidor; evita guardar si el texto no cambió. */
  private readonly ultimaGuardada = linkedSignal(() => this.respuestaGuardada() ?? '');
  readonly respuesta = linkedSignal(() => this.respuestaGuardada() ?? '');
  readonly mensajeError = signal('');

  guardarRespuesta(valor: string): void {
    this.respuesta.set(valor);
    if (this.bloqueado() || !this.muestraRespuesta() || valor === this.ultimaGuardada()) {
      return;
    }
    if (valor.length > RESPUESTA_SOLICITANTE_MAXIMO) {
      this.mensajeError.set('La respuesta a solicitante es demasiado larga.');
      return;
    }

    this.visitaService.guardarRespuestaSolicitante(this.idVisita(), valor).subscribe({
      next: (resultado) => {
        if (resultado?.success) {
          this.ultimaGuardada.set(valor);
        } else {
          this.mensajeError.set(resultado?.msg || 'No se pudo guardar la respuesta a solicitante.');
        }
      },
      error: (error: HttpErrorResponse) =>
        this.mensajeError.set(
          error.error?.msg || error.error?.message || 'No se pudo guardar la respuesta a solicitante.',
        ),
    });
  }
}
