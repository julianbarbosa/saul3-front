import { Component, inject, output } from '@angular/core';

import { InputText } from '../../../../shared/components/input-text/input-text';
import { ModalMensajeComponent } from '../../../../shared/components/modal-mensaje/modal-mensaje';
import { Textarea } from '../../../../shared/components/textarea/textarea';
import { AccionesAdministrativasVisitaService } from '../../services/acciones-administrativas-visita.service';

/**
 * Modal de Cambiar radicado, Anular asignación y Anular visita: pide el motivo y, si aplica,
 * el radicado nuevo. El estado lo lleva `AccionesAdministrativasVisitaService`, que provee la
 * pantalla que lo usa (gestión o bandeja); al pulsar el botón de la acción emite `confirmar`.
 */
@Component({
  selector: 'app-modal-accion-administrativa',
  imports: [InputText, ModalMensajeComponent, Textarea],
  templateUrl: './modal-accion-administrativa.html',
})
export class ModalAccionAdministrativa {
  readonly acciones = inject(AccionesAdministrativasVisitaService);
  readonly confirmar = output<void>();
}
