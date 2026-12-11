import { Component, computed, inject, input, output } from '@angular/core';

import { PermisosService } from '../../../../core/services/permisos.service';
import { Button } from '../../../../shared/components/button/button';

export const PERMISO_VISITA_GESTIONAR = 'visita_gestionar';
export const PERMISO_VISITA_REVISAR = 'visita_revisar';
export const PERMISO_VISITA_FIRMAR = 'visita_firmar';

const PERMISOS_VISITA = [
  PERMISO_VISITA_GESTIONAR,
  PERMISO_VISITA_REVISAR,
  PERMISO_VISITA_FIRMAR,
] as const;

export interface EstadoVisitaAccion {
  codigo?: string | null;
  nombre?: string | null;
}

@Component({
  selector: 'app-acciones-visita',
  imports: [Button],
  templateUrl: './acciones-visita.html',
  styleUrl: './acciones-visita.css',
})
export class AccionesVisita {
  private readonly permisos = inject(PermisosService);

  readonly estado = input<EstadoVisitaAccion | null>(null);
  /** Usuario asignado como visitador de la visita (`idVisitador` del GET /visita/{id}). */
  readonly idVisitador = input<number | null>(null);
  readonly generandoInforme = input(false);
  readonly guardando = input(false);
  readonly modoObservacion = input(false);

  readonly generarPdf = output<void>();
  readonly guardar = output<void>();
  readonly enviarRevision = output<void>();
  readonly devolver = output<void>();
  readonly pasarFirma = output<void>();
  readonly firmar = output<void>();
  readonly previsualizarRespuesta = output<void>();
  readonly cambiarRadicado = output<void>();
  readonly anularAsignacion = output<void>();
  readonly anularVisita = output<void>();

  readonly tieneAlgunPermiso = computed(() => this.permisos.tieneAlguno(PERMISOS_VISITA));

  readonly tituloSeccion = computed(() => {
    if (
      this.puedeActuar(PERMISO_VISITA_GESTIONAR, ['pendientevisita', 'devuelto']) &&
      this.esUsuarioVisitador()
    ) {
      return 'Gestión de la Visita';
    }
    if (this.puedeActuar(PERMISO_VISITA_REVISAR, ['pendienteverificar'])) {
      return 'Revisión de la Visita';
    }
    if (this.puedeActuar(PERMISO_VISITA_FIRMAR, ['preaprobada'])) {
      return 'Firma de Visita';
    }
    return 'Acciones de la Visita';
  });

  /** Estados en los que se permiten las acciones administrativas (radicado y anulaciones). */
  readonly estadosAdministrativos: readonly string[] = [
    'preaprobada',
    'pendienteverificar',
    'devuelto',
    'pendientevisita',
  ];

  /** Hay al menos una acción administrativa para mostrar (recuadro «Acciones de la visita»). */
  readonly tieneAccionesAdministrativas = computed(() =>
    ['visita_editar_radicado', 'visita_anular_asignacion', 'visita_anular_visita'].some((permiso) =>
      this.puedeActuar(permiso, this.estadosAdministrativos),
    ),
  );

  /** El visitador asignado a la visita coincide con el usuario autenticado. */
  esUsuarioVisitador(): boolean {
    const usuarioId = this.permisos.userId();
    const visitadorId = this.idVisitador();
    return usuarioId != null && visitadorId != null && usuarioId === visitadorId;
  }

  /** Permiso y código de estado: el código se compara sin importar mayúsculas ni espacios. */
  puedeActuar(permiso: string, codigosEstado: readonly string[]): boolean {
    if (this.modoObservacion() || !this.permisos.tiene(permiso)) {
      return false;
    }
    const codigo = (this.estado()?.codigo ?? '').trim().toLowerCase();
    return codigosEstado.some((permitido) => codigo === permitido.trim().toLowerCase());
  }
}
