import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { VisitaDuplicada } from '../../../../core/interfaces/visita.interface';

const COINCIDE_POR: Record<VisitaDuplicada['coincidePor'], string> = {
  direccion: 'Dirección',
  npn: 'NPN',
  direccion_npn: 'Dirección y NPN',
};

/**
 * Aviso de visitas en proceso con la misma dirección o NPN (saul2: /visita/validar-direccion).
 * Solo informa: «Continuar» cierra el aviso y el usuario sigue con la visita.
 */
@Component({
  selector: 'app-visitas-duplicadas',
  imports: [],
  templateUrl: './visitas-duplicadas.html',
  styleUrl: './visitas-duplicadas.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisitasDuplicadas {
  readonly visitas = input.required<VisitaDuplicada[]>();
  readonly continuar = output<void>();

  coincidePor(visita: VisitaDuplicada): string {
    return COINCIDE_POR[visita.coincidePor] ?? 'Dirección';
  }
}
